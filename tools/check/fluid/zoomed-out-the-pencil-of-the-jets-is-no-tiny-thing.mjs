import { section, ok, openBare, rest } from '../harness.mjs';

// -- his note of Tue 8 Dec 2026, 15:53, on 4∗2 in the Jets at one scale on his iPad, drawing with the pencil at
// zooms from 0.56 to 5.4: "I think the pencil drawing multiscale thing got broken. Like, when I zoom in, um, it looks
// good, but, uh, on a zoomed-out scale, it's not proportional to the pencil size, so it still gives a tiny, tiny
// thing." The two bounds of Mon 7 Dec made the pencil 0.045 of the tile's inradius on 4∗2: 2.3 px of radius as it
// opened on the iPad, 1.3 px zoomed out, and the pencil's own 14 px only from six times. Since Wed 9 Dec the one
// bound is 0.24 of the inradius (the other session's change, main ace76304; 0.7 of it for the Jets' pencil): 8.6 px
// as it opens, 4.8 px zoomed out, the pencil's own from a little over one and a half times.
section('his note of Tue 8 Dec 2026, 15:53: zoomed out, the pencil of the Jets is no tiny thing', async () => {
  const pad = { viewport: { width: 1376, height: 900 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
  const phone = { viewport: { width: 448, height: 880 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
  const BOUND = 0.24 * 0.4 * Math.SQRT2, JETS = 0.7;
  /** Open `hash` with the pencil on, at `zoom` times its opening scale; a pencil draws one stroke under the middle. How wide it was laid. */
  const drawn = async (dev, hash, zoom) => {
    const { ctx, page } = await openBare(dev, hash);
    await page.waitForFunction(() => window.orbiflow.fluid().ready && window.orbiflow.fluid().active, null, { timeout: 20000 });
    await page.evaluate(() => window.orbiflow.setFluidMode('draw'));
    if (zoom) await page.evaluate((z) => window.orbiflow.setZoom(z), zoom);
    await rest(page);
    const out = await page.evaluate(async () => {
      const el = document.getElementById('c2'), b = el.getBoundingClientRect(), fr = () => new Promise((f) => requestAnimationFrame(f));
      let t = performance.now();
      const ev = (type, x, y, dt) => {
        t += dt;
        const e = new PointerEvent(type, { pointerId: 9, pointerType: 'pen', isPrimary: true, clientX: x, clientY: y, bubbles: true, cancelable: true, buttons: type === 'pointerup' ? 0 : 1 });
        Object.defineProperty(e, 'timeStamp', { value: t });
        el.dispatchEvent(e);
      };
      const long = Math.min(240, 0.5 * b.width), x0 = b.left + b.width / 2 - long / 2, y = b.top + b.height / 2 + 31, was = window.orbiflow.painted();
      ev('pointerdown', x0, y, 0); await fr();
      for (let i = 1; i <= 20; i++) { ev('pointermove', x0 + (long * i) / 20, y, 16); await fr(); }
      ev('pointerup', x0 + long, y, 8);
      for (let i = 0; i < 6; i++) await fr();
      const p = window.orbiflow.painted(), v = window.orbiflow.disc.paintView(), st = window.orbiflow.state();
      return { radius: p.radius, splats: p.splats - was.splats, strokes: p.strokes - was.strokes, scale: v.scaleE, target: v.targetPx, zoom: st.zoom, print: st.print, kind: v.kind, multi: /multi=1/.test(location.hash) };
    });
    await ctx.close();
    return { ...out, px: out.radius * out.scale, tile: Math.SQRT2 * out.scale, asked: JETS * out.target };
  };
  const said = (o) => `${o.px.toFixed(1)} px at ${o.zoom.toFixed(2)} times`;
  const open = await drawn(pad, 'k=4*2&print=jets');
  ok(open.kind === 'E' && open.print === 'jets' && !open.multi && open.strokes === 1 && open.splats > 4 && Math.abs(open.asked - 14) < 0.05,
    '4∗2 in the Jets at one scale on a screen the size of his iPad, the pencil on: a pencil draws a stroke; the pencil\'s own size there is 14 px of radius',
    `(${open.splats} splats; the screen asks for ${open.asked.toFixed(1)} px; the tiles are ${open.tile.toFixed(0)} px across)`);
  ok(Math.abs(open.radius - JETS * BOUND) < 1e-9 && open.px > 7 && open.px < open.asked,
    '... as it opens the pencil is 0.7 of 0.24 of the tile\'s inradius: over 7 px of radius (it was 2.3 px)',
    `(a radius of ${open.radius.toFixed(4)}: ${open.px.toFixed(2)} px)`);
  const out = await drawn(pad, 'k=4*2&print=jets', 0.56);
  ok(out.zoom < 0.57 && Math.abs(out.radius - JETS * BOUND) < 1e-9 && out.px > 4 && Math.abs(out.px / open.px - out.scale / open.scale) < 1e-6,
    '... zoomed out to 0.56, as he had it: over 4 px of radius (it was 1.3 px), the same width against the tiles',
    `(${out.px.toFixed(2)} px on tiles ${out.tile.toFixed(0)} px across)`);
  ok((3.4 * out.px) / out.tile < 0.25 && (3.4 * out.px) / out.tile > 0.2 && (3.4 * out.asked) / out.tile > 0.5,
    '... the ink of a stroke is under a quarter of a tile\'s breadth there: the pencil\'s own 14 px would fill over half of every tile',
    `(the ink ${(3.4 * out.px).toFixed(0)} px of ${out.tile.toFixed(0)}; at the pencil\'s own size ${(3.4 * out.asked).toFixed(0)} px)`);
  const ins = [];
  for (const z of [2, 3.47, 5.37]) ins.push(await drawn(pad, 'k=4*2&print=jets', z));
  ok(ins.every((o) => Math.abs(o.px - o.asked) < 0.05 && o.radius < JETS * BOUND),
    '... zoomed in twice, 3.5 times and 5.4 times, as he had it: the pencil\'s own 14 px at each (it came to that only from six times)',
    `(${ins.map(said).join('; ')})`);
  const near15 = [await drawn(pad, 'k=4*2&print=jets', 1.4), await drawn(pad, 'k=4*2&print=jets', 1.8)];
  ok(Math.abs(near15[0].radius - JETS * BOUND) < 1e-9 && near15[0].px < near15[0].asked && near15[0].px > 0.8 * near15[0].asked && Math.abs(near15[1].px - near15[1].asked) < 0.05,
    '... the two measures meet a little over one and a half times the opening scale: at 1.4 times the tile\'s bound still, at 1.8 times the pencil\'s own',
    `(${near15.map(said).join('; ')})`);
  const star = await drawn(pad, 'k=*632&print=jets'), starPhone = await drawn(phone, 'k=*632&print=jets');
  ok(Math.abs(star.radius - JETS * BOUND) < 1e-9 && star.px > 6 && Math.abs(starPhone.radius - JETS * BOUND) < 1e-9 && starPhone.px > 3,
    '... ∗632, the wallpaper that opens smallest: over 6 px on that screen and over 3 px on a phone (it was 1.5 px and 0.7 px)',
    `(${star.px.toFixed(2)} px on tiles ${star.tile.toFixed(0)} px across; on a phone ${starPhone.px.toFixed(2)} px on tiles of ${starPhone.tile.toFixed(0)})`);
  const low = await drawn(pad, 'k=2222&print=jets'), lowOut = await drawn(pad, 'k=2222&print=jets', 0.56);
  ok(Math.abs(low.px - low.asked) < 0.05 && Math.abs(lowOut.radius - JETS * BOUND) < 1e-9 && lowOut.px > 8,
    '... 2222, whose tiles open large: the pencil\'s own 14 px as it opens (the eighth had made it 8.9 px), and over 8 px zoomed out to 0.56',
    `(${low.px.toFixed(2)} px as it opens; ${lowOut.px.toFixed(2)} px zoomed out)`);
}, 4);

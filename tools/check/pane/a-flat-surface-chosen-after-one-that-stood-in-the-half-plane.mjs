import { section, ok, waitFrames, openBare, rest } from '../harness.mjs';

// -- his notes of Mon 7 Dec 2026, 09:39 ("I just opened the O animation, and the screen is rendered as black ... when I
// pressed reload, then it returned to a good location. So maybe when selecting surfaces ... when changing surface, it
// should just reload to a default location") and 09:40 ("I just selected O, and when I pressed play, everything
// disappeared. I was using Voronoi visualization"). He had come from `ff` in the half-plane. The place was the
// default one already; what was wrong was the drawing: a flat pattern in motion was handed the half-plane the surface
// before it had stood in, and nothing of it was drawn until it rested. Now a picture that is not hyperbolic is never
// handed the hyperbolic plane's chart (disc.js, hypChart), and the choice is kept for the next hyperbolic surface.
section('his notes of Mon 7 Dec 2026, 09:39 and 09:40: a flat surface chosen after one that stood in the half-plane is drawn while it plays, and opens at its own first place', async () => {
  // read from the screen: how much of the picture is not its ground
  const inked = async (pg) => {
    const b64 = (await pg.locator('#c2').screenshot()).toString('base64');
    return pg.evaluate(async (b64) => {
      const img = new Image(); img.src = 'data:image/png;base64,' + b64; await img.decode();
      const cv = document.createElement('canvas'); cv.width = img.width; cv.height = img.height;
      const g = cv.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0);
      const d = g.getImageData(0, 0, cv.width, cv.height).data, w = cv.width, h = cv.height, count = new Map(), pts = [];
      for (let y = 4; y < h - 4; y += 4) for (let x = 4; x < w - 4; x += 4) { const i = 4 * (y * w + x), c = (d[i] << 16) | (d[i + 1] << 8) | d[i + 2]; pts.push(c); count.set(c, (count.get(c) || 0) + 1); }
      let ground = 0, most = 0;
      for (const [c, k] of count) if (k > most) { most = k; ground = c; }
      const far = (c) => Math.max(Math.abs((c >> 16) - (ground >> 16)), Math.abs(((c >> 8) & 255) - ((ground >> 8) & 255)), Math.abs((c & 255) - (ground & 255)));
      let ink = 0;
      for (const c of pts) if (far(c) > 40) ink++;
      return pts.length ? ink / pts.length : 0;
    }, b64);
  };
  const pc = (x) => `${(100 * x).toFixed(1)} %`;
  const sliding = (pg) => pg.waitForFunction(() => { const p = window.orbiflow.play(); return !!p && p.kind === 'go' && p.done > 0.05; }, null, { timeout: 20000 }).then(() => true).catch(() => false);
  const typed = async (pg, sig, want = sig) => { await pg.fill('#custom-in', sig); await pg.waitForFunction((s) => window.orbiflow.state().sig === s, want, { timeout: 8000 }).catch(() => null); await waitFrames(pg, 2); };
  const look = (pg) => pg.evaluate(() => { const st = window.orbiflow.state(), p = window.orbiflow.play(); return { sig: st.sig, kind: st.kind, chart: st.chart, zoom: st.zoom, play: p ? p.kind : null, address: st.address || '' }; });
  const desk = { viewport: { width: 1280, height: 860 } };
  // (09:39: a surface plays in the half-plane, and a flat one is typed over it. Play goes on over the change.)
  for (const [what, first, sig] of [
    ['the torus typed while ff plays in the half-plane, the marks hidden, in the chainmail (as he had it)', 'k=ff&chart=uhp&print=chain&marks=0', 'o'],
    ['the same with the marks shown', 'k=ff&chart=uhp&print=chain&marks=1', 'o'],
    ['2222 typed over ff in the half-plane', 'k=ff&chart=uhp&print=chain&marks=0', '2222'],
    ['the torus typed over ff in the half-plane, in the print of figures', 'k=ff&chart=uhp&print=commas&marks=0', 'o'],
    ['the torus typed over 3333 in the half-plane', 'k=3333&chart=uhp&print=chain&marks=0', 'o'],
  ]) {
    const { ctx, page: L } = await openBare(desk, first);
    await rest(L);
    await L.click('#go2'); await L.waitForFunction(() => !!window.orbiflow.play(), null, { timeout: 8000 }).catch(() => null);
    await typed(L, sig);
    const went = await sliding(L), ink = await inked(L), s = await look(L);
    ok(s.sig === sig && s.kind === 'E' && went && ink > 0.03, `${what}: the pattern is in the picture while it slides`, `(${pc(ink)} of the picture is not its ground; Play: ${s.play || 'off'})`);
    await ctx.close();
  }
  // (09:40: the flat surface typed first, at rest, and Play pressed on it)
  {
    const { ctx, page: L } = await openBare(desk, 'k=ff&chart=uhp&print=chain&marks=0');
    await rest(L);
    await typed(L, 'o'); await rest(L);
    const still = await inked(L);
    await L.click('#go2');
    const went = await sliding(L), ink = await inked(L);
    ok(still > 0.03 && went && ink > 0.03 && ink > 0.4 * still, 'the torus typed after ff stood in the half-plane, then Play pressed: nothing disappears', `(not ground: ${pc(still)} at rest, ${pc(ink)} while it slides)`);
    // (the half-plane is still the choice, and the next hyperbolic surface opens in it, drawn as a half-plane: a
    // corner of the picture is a point of the plane there, and outside the disc)
    await L.click('#go2'); await L.waitForFunction(() => !window.orbiflow.play(), null, { timeout: 8000 }).catch(() => null);
    await typed(L, '3333'); await rest(L);
    const s = await look(L), corner = await L.evaluate(() => !!window.orbiflow.disc.toPoint(3, 3)), ink3 = await inked(L);
    ok(s.sig === '3333' && s.chart === 'uhp' && corner && ink3 > 0.03, 'and the half-plane is kept for the next hyperbolic surface: 3333 typed after the torus opens in it', `(${s.chart}; a corner of the picture is ${corner ? 'a point of the plane' : 'outside it'}; ${pc(ink3)} not ground)`);
    await ctx.close();
  }
  // (what he asked for: "when changing surface, it should just reload to a default location". A surface zoomed and
  // slid, then another typed: the new one stands at its own first place and size)
  for (const [first, sig] of [['k=ff&chart=uhp&print=chain', 'o'], ['k=2222&print=chain', '333'], ['k=3333&print=chain', '2222']]) {
    const { ctx, page: L } = await openBare(desk, first);
    await rest(L);
    await L.evaluate(() => window.orbiflow.setZoom(1.8)); await rest(L);
    const box = await L.locator('#c2').boundingBox();
    await L.mouse.move(box.x + box.width / 2, box.y + box.height / 2); await L.mouse.down();
    for (let i = 1; i <= 8; i++) { await L.mouse.move(box.x + box.width / 2 + 11 * i, box.y + box.height / 2 - 6 * i); await L.waitForTimeout(16); }
    await L.mouse.up(); await rest(L); await L.waitForTimeout(300);
    const was = await look(L);
    await typed(L, sig); await rest(L);
    const s = await look(L), fresh = await (async () => { const { ctx: c2, page: F } = await openBare(desk, `k=${sig}&print=chain`); await rest(F); const f = await look(F); await c2.close(); return f; })();
    const place = (a) => (/[?&#]v=([^&]*)/.exec(a) || [])[1] || '';
    ok(Math.abs(was.zoom - 1.8) < 0.05 && !!place(was.address) && s.sig === sig && Math.abs(s.zoom - fresh.zoom) < 1e-6 && place(s.address) === place(fresh.address) && !place(s.address),
      `${was.sig} zoomed and slid, then ${sig} typed: the new surface stands at its first place and size, as it does opened from its address`,
      `(before: zoom ${was.zoom.toFixed(2)}, slid to ${place(was.address) || 'nowhere'}; after: zoom ${s.zoom.toFixed(2)}, ${place(s.address) ? 'slid to ' + place(s.address) : 'not slid'})`);
    await ctx.close();
  }
}, 9);

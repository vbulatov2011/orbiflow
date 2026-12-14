import { base, section, browser, errors, ok, waitFrames, openBare, rest } from '../harness.mjs';

// -- his note of Mon 7 Dec 2026, 17:02: "in the film strip view for the [frieze] symmetries, I don't understand what
// this dashed line means. Does it need to be there? It's not a generator". The two dashed lines along a frieze's
// band were its open edges: where the strip runs out, and no motion of the group. They are not drawn any more, on
// the strip or on the ring. The tint beyond the band, which comes and goes with the marks, stays.
section('his note of Mon 7 Dec 2026, 17:02: no dashed line along a frieze\'s band, on its strip or on its ring; the tint beyond the band stays', async () => {
  // Read from the screen: down a column from the top of the picture there is the ground beyond the band (tinted),
  // then the band's own ground. A dash stood between the two, far from both in colour.
  const edges = async (pg, x0, x1) => {
    const b64 = (await pg.locator('#c2').screenshot()).toString('base64');
    return pg.evaluate(async ([b64, x0, x1]) => {
      const img = new Image(); img.src = 'data:image/png;base64,' + b64; await img.decode();
      const cv = document.createElement('canvas'); cv.width = img.width; cv.height = img.height;
      const g = cv.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0);
      const d = g.getImageData(0, 0, cv.width, cv.height).data, w = cv.width, h = cv.height;
      const at = (x, y) => { const i = 4 * (y * w + x); return [d[i], d[i + 1], d[i + 2]]; };
      const far = (a, b) => Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]), Math.abs(a[2] - b[2]));
      let cols = 0, found = 0, dashed = 0, step = 0, worst = 0, run = 0;
      for (let x = Math.round(x0 * w); x < Math.round(x1 * w); x++) {
        cols++;
        const was = run; run = 0;                               // (how many columns side by side have a dash, up to this one)
        const top = at(x, 4);
        let y = 5;
        while (y < 0.6 * h && far(at(x, y), top) <= 3) y++;
        if (!(y < 0.6 * h - 8)) continue;                       // (one ground all the way down: no edge of a band in this column)
        const jump = far(at(x, y + 6), top);
        if (jump > 28 || jump < 3) continue;                    // (the print or a mark, not the band's ground; or a speck)
        found++; step = Math.max(step, jump);
        let m = 0;
        for (let k = 0; k < 6; k++) m = Math.max(m, far(at(x, y + k), top));
        // (a dash lies along the edge, three columns of it or more side by side. A mirror of ∗22∞ stands across the band, and
        //  its end at the edge, a pixel or two wide, was taken for a dash wherever the slide had put one under this look: the
        //  check failed by turns)
        if (m > 24) { run = was + 1; dashed += run === 3 ? 3 : run > 3 ? 1 : 0; }
        if (!(m > 24) || run >= 3) worst = Math.max(worst, m);
      }
      return { cols, found, dashed, step, worst };
    }, [b64, x0, x1]);
  };
  const setMarks = async (pg, on) => { await pg.evaluate((on) => window.orbiflow.setMarks(on), on); await pg.waitForFunction((on) => { const q = window.orbiflow.marksShown(); return !!q && q.off === !on; }, on, { timeout: 8000 }).catch(() => null); await waitFrames(pg, 3); await rest(pg); };
  // (the Fluid print has a ground of its own inside the band, so its band shows with the marks off too: `own`)
  for (const [what, hash, x0, x1, scheme, own] of [
    ['22∞ on its strip, in the chainmail', 'k=22i&chart=plane&print=chain', 0.05, 0.95, 'dark'],
    ['22∞ on its strip, in the chainmail, on the light page', 'k=22i&chart=plane&print=chain', 0.05, 0.95, 'light'],
    ['∞∞ on its strip, in commas', 'k=ii&chart=plane&print=commas', 0.05, 0.95, 'dark'],
    ['22∞ on its strip, in the Fluid print before a stroke', 'k=22i&chart=plane&print=fluid', 0.05, 0.95, 'dark', true],
    // (the ring is named since a frieze opens in its strip: his note of Fri 11 Dec 2026, 11:41. Until Sat 12 Dec these two
    //  looked at the strip again)
    ['22∞ on its ring, in the chainmail', 'k=22i&chart=ring&print=chain', 0.44, 0.56, 'dark'],
    ['∗22∞ on its ring, in the chainmail, on the light page', 'k=*22i&chart=ring&print=chain', 0.44, 0.56, 'light'],
    ['∗22∞ on its strip, in the chainmail', 'k=*22i&chart=plane&print=chain', 0.05, 0.95, 'dark'],
  ]) {
    // (the page is dark whatever the device asks for since Fri 11 Dec 2026, 14:26: the light one is asked for in the address)
    const { ctx, page: L } = await openBare({ viewport: { width: 900, height: 800 }, colorScheme: scheme }, hash + (scheme === 'light' ? '&theme=light' : ''));
    await rest(L);
    await setMarks(L, true);
    const on = await edges(L, x0, x1), s = await L.evaluate(() => { const q = window.orbiflow.marksShown(); return { off: !q || q.off, open: q ? q.open : -1 }; });
    // (a first move: the renderer that draws a moving picture is given the same list; then at rest again)
    const box = await L.locator('#c2').boundingBox();
    await L.mouse.move(box.x + box.width / 2, box.y + box.height / 2); await L.mouse.down();
    for (let i = 1; i <= 6; i++) { await L.mouse.move(box.x + box.width / 2 + 9 * i, box.y + box.height / 2); await L.waitForTimeout(16); }
    await L.mouse.up(); await rest(L); await L.waitForTimeout(300);
    const moved = await edges(L, x0, x1);
    await setMarks(L, false);
    const off = await edges(L, x0, x1);
    ok(!s.off && on.found >= 0.8 * on.cols && on.dashed === 0 && on.step >= 4 && moved.found >= 0.8 * moved.cols && moved.dashed === 0 && (own ? off.dashed === 0 : off.found <= 0.02 * off.cols),
      `${what}, with the marks on: down from the top of the picture the tinted ground beyond the band gives way to the band's own, and no dash stands between them, at rest and after the pattern is slid; with the marks off ${own ? 'the print\'s own ground in the band is all that tells it, and no dash there either' : 'the ground is one'}`,
      `(${on.found} of ${on.cols} columns reach the band's edge, ${on.dashed} with a dash; the two grounds ${on.step} apart, nothing between them more than ${on.worst} from the first; after a slide ${moved.dashed} with a dash of ${moved.found}; marks off: ${off.found} columns with an edge, ${off.dashed} with a dash)`);
    await ctx.close();
  }
  // a browser that gives no WebGL: the page's other painter (2D) draws the lines and the tint, and it had the dashes too
  {
    const nctx = await browser.newContext({ viewport: { width: 900, height: 800 }, colorScheme: 'dark' });
    await nctx.addInitScript(() => { const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (kind, ...a) { return kind === 'webgl2' ? null : g.call(this, kind, ...a); }; });
    const N = await nctx.newPage();
    N.on('console', (m) => { if (m.type() === 'error' && !/favicon/.test(m.text())) errors.push(m.text()); });
    N.on('pageerror', (e) => errors.push(e.message));
    await N.goto(base + '#k=22i&chart=plane&print=chain', { waitUntil: 'load' });
    await N.waitForFunction(() => window.orbiflow && window.orbiflow.state && window.orbiflow.state().sig, null, { timeout: 15000 });
    await rest(N);
    await setMarks(N, true);
    const gl = await N.evaluate(() => !!window.orbiflow.disc.chainGL()), s = await N.evaluate(() => { const q = window.orbiflow.marksShown(), st = window.orbiflow.state(); return { off: !q || q.off, sig: st.sig, chart: st.chart, print: st.print }; });
    const on = await edges(N, 0.05, 0.95);
    await setMarks(N, false);
    const off = await edges(N, 0.05, 0.95);
    ok(!gl && !s.off && s.chart === 'plane' && on.found >= 0.8 * on.cols && on.dashed === 0 && on.step >= 4 && off.found <= 0.02 * off.cols,
      'a browser that gives no WebGL, 22∞ on its strip in the chainmail: the page\'s 2D painter draws the picture, and it too lays the tint beyond the band and no dash; with the marks off the ground is one',
      `(WebGL draws: ${gl}; ${s.sig} in the ${s.chart}, ${s.print}; ${on.found} of ${on.cols} columns reach the band's edge, ${on.dashed} with a dash; the two grounds ${on.step} apart, nothing between them more than ${on.worst} from the first; marks off: ${off.found} columns with an edge)`);
    await nctx.close();
  }
  // his screen: 22∞ on its strip in the Jets on a phone, the marks on, zoomed in
  {
    const { ctx, page: P } = await openBare({ viewport: { width: 448, height: 880 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }, 'k=22i&chart=plane&print=jets&marks=1&z=2.104');
    await rest(P);
    const s = await P.evaluate(() => { const q = window.orbiflow.marksShown(), st = window.orbiflow.state(); return { off: !q || q.off, cones: q ? q.cones : 0, chart: st.chart, zoom: st.zoom }; });
    ok(!s.off && s.cones >= 2 && s.chart === 'plane', 'his screen, 22∞ on its strip in the Jets with the marks on, zoomed in: the half-turn points keep their marks', `(${s.cones} marks of points; the ${s.chart}, zoom ${Number.isFinite(s.zoom) ? s.zoom.toFixed(2) : s.zoom})`);
    await ctx.close();
  }
}, 8);

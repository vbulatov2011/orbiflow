import { section, errors, ok, waitFrames, open, rest } from '../harness.mjs';
import { CHART } from '../helpers/chart.mjs';

section('his note of Mon 7 Dec 2026, 21:48: the half-plane is not zoomed out, and its rim stays at the foot of the picture ("the bottom one third of the visualization window is just black, which is weird")', async () => {
  const err0 = errors.length;
  const his = { viewport: { width: 1728, height: 929 }, colorScheme: 'dark' };
  const phone = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, colorScheme: 'dark' };
  const HIS = 'k=23f&p=01a&c=2.4_0_1_m0', CHAIN = '&print=chain&marks=0';
  const STRIP = 14.5;                                                     // (chart.js, chartGeom: the rim's line stands 10 to 14 px above the foot of the picture)
  // (the picture: its zoom, its address, its view; and where the chart's own rule puts the rim in it at a zoom)
  const look = (pg) => pg.evaluate(() => {
    const s = window.orbiflow.state(), r = document.getElementById('c2').getBoundingClientRect(), p = window.orbiflow.play();
    // (pane: the zoom the pattern's other painter has been told, which the page keeps in step with its own)
    let pane = null; try { const a = window.orbiflow.paneApi && window.orbiflow.paneApi(); pane = a && a.getZoom ? a.getZoom() : null; } catch { pane = null; }
    return { sig: s.sig, chart: s.chart, print: s.print, zoom: s.zoom, pane, address: s.address, angle: s.uhpAngle, W: r.width, H: r.height, view: window.orbiflow.model().st.view.slice(), going: !!(p && p.kind === 'go') };
  });
  const rimOf = (q, zoom = q.zoom) => { const G = CHART.chartGeom('uhp', q.W, q.H, q.angle, zoom); return { y0: G.y0, foot: G.y0Base, under: q.H - G.y0 }; };
  // (where the rim stood that evening at a zoom under 1: a zoom held the place one unit above the rim, so the rim rose.
  // Since the other session's c51121a3 of that night the chart keeps the rim at the foot there)
  const roseOf = (q, zoom) => { const G = CHART.chartGeom('uhp', q.W, q.H, q.angle, 1), y0 = G.y0Base - G.SBase + zoom * G.SBase; return { y0, foot: G.y0Base, under: q.H - y0 }; };
  const atFoot = (q) => { const r = rimOf(q); return Math.abs(r.y0 - r.foot) < 1e-6; };
  // (how much of the picture, from its foot up, has nothing drawn in it, in CSS px. The page reads its picture back
  // on white, and under the rim the half-plane draws nothing: there the reading is white, row after row)
  const bare = (pg) => pg.evaluate(() => {
    const sh = window.orbiflow.shot(), d = sh.data, w = sh.w, h = d.length / 4 / w, r = document.getElementById('c2').getBoundingClientRect();
    let rows = 0;
    for (let y = h - 1; y >= 0; y--) {
      let white = true;
      for (let x = 0; x < w; x += 2) { const i = 4 * (y * w + x); if (d[i] < 250 || d[i + 1] < 250 || d[i + 2] < 250) { white = false; break; } }
      if (!white) break;
      rows++;
    }
    return (rows * r.height) / h;
  });
  const same = (a, b, eps) => a.length === b.length && a.every((v, i) => Math.abs(v - b[i]) < eps);
  const noZoom = (q) => !/[&]z=/.test(q.address);
  const f1 = (v) => v.toFixed(1), r0 = (v) => Math.round(v), pc = (v) => Math.round(100 * v);

  // -- his surface at the address he had, on his screen
  const { ctx, page: P } = await open(his, HIS + '&chart=uhp' + CHAIN + '&z=0.35', true, true);
  await rest(P);
  const g = await look(P), b = await bare(P), was = roseOf(g, 0.35);
  ok(g.sig === '23f' && g.chart === 'uhp' && g.zoom === 1 && noZoom(g) && atFoot(g) && b <= STRIP && was.under > 0.2 * g.H,
    '23f in the half-plane, at the address he had (zoomed out to 0.35; a window of 1728 by 929), opens at zoom 1 and its address says no zoom: the rim stands at the foot of the picture, and under it is the strip its line stands in and no more (at 0.35 the rim stood a quarter of the picture above the foot, with nothing under it)',
    `(${g.sig} in ${g.chart}, zoom ${g.zoom}; the picture ${r0(g.W)} by ${r0(g.H)} px; nothing drawn in its lowest ${f1(b)} px; at 0.35 the rim stood ${r0(was.under)} px above the foot: ${pc(was.under / g.H)} in a hundred of the picture; ${g.address})`);

  // -- a pinch out at the least, and the page asked for less
  const box = await P.locator('#c2').boundingBox(), cx = box.x + box.width / 2, cy = box.y + box.height / 2;
  const wheel = async (dy, n) => { await P.mouse.move(cx + 100, cy + 40); await P.keyboard.down('Control'); for (let k = 0; k < n; k++) { await P.mouse.wheel(0, dy); await P.waitForTimeout(40); } await P.keyboard.up('Control'); await rest(P); await P.waitForTimeout(200); await rest(P); };
  {
    await wheel(120, 6);
    const out = await look(P), asked = await P.evaluate(() => window.orbiflow.setZoom(0.5)); await rest(P);
    const after = await look(P), ab = await bare(P);
    ok(out.zoom === 1 && same(out.view, g.view, 1e-12) && asked === 1 && after.zoom === 1 && atFoot(after) && noZoom(after) && ab <= STRIP,
      'a pinch out there changes nothing: the zoom stays 1 and the picture stands as it stood; and a zoom of 0.5 asked of the page gives 1',
      `(after the pinch: zoom ${out.zoom}, the view ${same(out.view, g.view, 1e-12) ? 'as it was' : 'moved'}; 0.5 asked gave ${asked}; nothing drawn in the lowest ${f1(ab)} px)`);
  }

  // -- in about a place off the middle, and out again
  {
    await wheel(-120, 6);
    const inn = await look(P), ri = rimOf(inn);
    await wheel(120, 16);
    const back = await look(P), rb = rimOf(back), bb = await bare(P);
    ok(inn.zoom > 1.5 && ri.y0 > ri.foot + 50 && Math.abs(back.zoom - 1) < 1e-9 && Math.abs(rb.y0 - rb.foot) < 1e-6 && same(back.view, g.view, 1e-6) && bb <= STRIP,
      'a pinch in about a place off the middle zooms in, the rim going under the foot of the picture; the pinch out again stops at zoom 1, with the rim at the foot and the picture as it stood before the two',
      `(in: zoom ${inn.zoom.toFixed(3)}, the rim ${r0(ri.y0 - ri.foot)} px under the foot; out again: zoom ${back.zoom}, the rim ${(rb.y0 - rb.foot).toExponential(1)} px from the foot, the view ${same(back.view, g.view, 1e-6) ? 'as it was' : 'moved'}; nothing drawn in the lowest ${f1(bb)} px)`);
  }
  await ctx.close();

  // -- from a disc zoomed out, and on to the other disc
  {
    const { ctx: c2, page: D } = await open(his, HIS + CHAIN + '&z=0.35', true, true);
    await rest(D);
    const d0 = await look(D);
    await D.evaluate(() => window.orbiflow.setChart('uhp')); await rest(D); await D.waitForTimeout(300); await rest(D);
    const d1 = await look(D), db = await bare(D);
    await D.evaluate(() => window.orbiflow.setChart('klein')); await rest(D);
    const d2 = await look(D), dk = await D.evaluate(() => window.orbiflow.setZoom(0.2)); await rest(D);
    const d3 = await look(D);
    await D.evaluate(() => window.orbiflow.setChart('disc')); await rest(D);
    const d4 = await look(D);
    ok(d0.chart === 'disc' && d0.zoom === 0.35 && d0.pane === 0.35 && /[&]z=0\.35/.test(d0.address) && d1.chart === 'uhp' && d1.zoom === 1 && d1.pane === 1 && atFoot(d1) && db <= STRIP && /[&]chart=uhp/.test(d1.address) && noZoom(d1) && d2.chart === 'klein' && d2.zoom === 1 && dk === 0.35 && d3.zoom === 0.35 && d3.pane === 0.35 && d4.chart === 'disc' && d4.zoom === 0.35,
      'the Poincaré disc goes out to 0.35 as it did; the half-plane taken from there stands at zoom 1 with its rim at the foot (the pattern\'s other painter is told the same zoom), and the address says no zoom; the Klein disc after it has the zoom the half-plane left, 1, and goes out to 0.35 as it did, and the Poincaré disc keeps that',
      `(the disc ${d0.zoom}; the half-plane ${d1.zoom}, its other painter ${d1.pane}, nothing drawn in its lowest ${f1(db)} px, ${d1.address}; the Klein disc ${d2.zoom}, then 0.2 asked gave ${dk}; the disc again ${d4.zoom})`);

    // -- Play going while the view changes
    await D.evaluate(() => { window.orbiflow.setZoom(0.5); window.orbiflow.goOn(true); });
    const began = await D.waitForFunction(() => { const p = window.orbiflow.play(); return p && p.kind === 'go'; }, null, { timeout: 5000 }).then(() => true, () => false);
    const e0 = await look(D);
    await D.evaluate(() => window.orbiflow.setChart('uhp')); await D.waitForTimeout(600);
    const e1 = await look(D);
    await D.evaluate(() => window.orbiflow.goOn(false)); await rest(D);
    const e2 = await look(D), eb = await bare(D);
    ok(began && e0.zoom === 0.5 && e0.going && e1.chart === 'uhp' && e1.zoom === 1 && e1.going && atFoot(e1) && e2.zoom === 1 && eb <= STRIP,
      'with Play going in the disc at zoom 0.5, the half-plane is taken: it stands at zoom 1 and Play goes on',
      `(the disc: zoom ${e0.zoom}, Play ${e0.going ? 'going' : 'not going'}; the half-plane: zoom ${e1.zoom}, Play ${e1.going ? 'going' : 'stopped'}; at rest nothing drawn in the lowest ${f1(eb)} px)`);

    // -- a wallpaper typed over the half-plane, and a hyperbolic surface typed after it
    const type = async (text) => { await D.fill('#custom-in', text); await D.press('#custom-in', 'Enter'); await D.waitForFunction((t) => { const s = window.orbiflow.state(); return s.sig === t && !s.moving; }, text, { timeout: 15000 }).catch(() => null); await waitFrames(D, 3); };
    await type('2222');
    const w0 = await look(D), wz = await D.evaluate(() => window.orbiflow.setZoom(0.2)); await rest(D);
    await type('237');
    const w1 = await look(D), wb = await bare(D);
    ok(w0.sig === '2222' && wz === 0.35 && w1.sig === '237' && w1.chart === 'uhp' && w1.zoom === 1 && atFoot(w1) && wb <= STRIP,
      'a wallpaper typed over the half-plane goes out to 0.35 as it did (the rule is the half-plane\'s alone), and a hyperbolic surface typed after it opens in the half-plane at zoom 1, its rim at the foot',
      `(${w0.sig}: 0.2 asked gave ${wz}; ${w1.sig} in ${w1.chart} at zoom ${w1.zoom}, nothing drawn in the lowest ${f1(wb)} px)`);
    await c2.close();
  }

  // -- the Jets
  {
    const { ctx: c3, page: J } = await open(his, HIS + '&chart=uhp&print=jets&z=0.35', true, true);
    const up = await J.waitForFunction(() => { const s = window.orbiflow.state(), fl = window.orbiflow.fluid(); return s.print === 'jets' && fl.ready && fl.active && !s.moving && !!window.orbiflow.jets(); }, null, { timeout: 20000 }).then(() => true, () => false);
    await J.evaluate(() => window.orbiflow.jetsStep(300)); await waitFrames(J, 3);
    const j = await look(J), jb = await bare(J);
    ok(up && j.print === 'jets' && j.chart === 'uhp' && j.zoom === 1 && noZoom(j) && atFoot(j) && jb <= STRIP,
      'in the Jets the same: his address with the Jets opens at zoom 1, and the ink runs down to the rim at the foot of the picture',
      `(zoom ${j.zoom}; nothing drawn in the lowest ${f1(jb)} px of ${r0(j.H)}; ${j.address})`);
    await c3.close();
  }

  // -- a phone
  {
    const { ctx: c4, page: M } = await open(phone, HIS + '&chart=uhp' + CHAIN + '&z=0.35', true, true);
    await rest(M);
    const p = await look(M), pb = await bare(M), pw = roseOf(p, 0.35), pz = await M.evaluate(() => window.orbiflow.setZoom(0.4)); await rest(M);
    const p2 = await look(M);
    ok(p.chart === 'uhp' && p.zoom === 1 && noZoom(p) && atFoot(p) && pb <= STRIP && pz === 1 && p2.zoom === 1 && pw.under > 0.1 * p.H,
      'on a phone (390 by 844) the same: the address opens at zoom 1 with the rim at the foot of the picture, and 0.4 asked gives 1',
      `(the picture ${r0(p.W)} by ${r0(p.H)} px, zoom ${p.zoom}; nothing drawn in its lowest ${f1(pb)} px; at 0.35 the rim stood ${r0(pw.under)} px above the foot that evening)`);
    await c4.close();
  }
  ok(errors.length === err0, 'no error on the page through all of it', errors.slice(err0, err0 + 4).join(' | '));
}, 10);

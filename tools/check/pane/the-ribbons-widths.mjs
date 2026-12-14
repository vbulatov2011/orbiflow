import { section, ok, open, state, rest } from '../harness.mjs';

// ---- the ribbons' widths
section("the ribbons' widths", async () => {
  const phone = { viewport: { width: 448, height: 900 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
  const { ctx: xc, page: P } = await open(phone, 'k=23i', true, true);
  await rest(P);
  const shares = () => P.evaluate(() => { const d = window.orbiflow.shot().data, cols = ['#0072B2', '#D55E00', '#009E73', '#882E72', '#E69F00'].map((h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]), n = cols.map(() => 0); for (let i = 0; i < d.length; i += 4) cols.forEach((c, k) => { if (Math.abs(d[i] - c[0]) + Math.abs(d[i + 1] - c[1]) + Math.abs(d[i + 2] - c[2]) < 36) n[k]++; }); return n.slice(0, window.orbiflow.state().feats.length).map((x) => (100 * x) / (d.length / 4)); });
  const ribs = () => P.evaluate(() => (window.orbiflow.collar() || []).map((c) => (c ? 2 * (c.rib || 0.075) : 0)));
  const go = async (h, sig) => { await P.evaluate((h) => { location.hash = h; }, h); await P.waitForFunction((s) => window.orbiflow.state().sig === s, sig); await rest(P); };
  const spread = (s) => Math.max(...s) / Math.max(1e-9, Math.min(...s)), pc = (s) => s.map((x) => x.toFixed(1)).join(' ');
  let w = await ribs(), s = await shares();
  ok(w.length === 3 && w.every((x) => x > 0.02 && x < 0.06), '23∞: every ribbon is as narrow as the gap between its rim and its neighbours\'', `(${w.map((x) => x.toFixed(3)).join(' ')}; they were 0.150)`);
  ok(spread(s) < 2.7 && s.every((x) => x > 1.2), 'and no colour buries the others: each has its share of the picture', `(${pc(s)} % of the pane; it was 13.4 1.1 0.8)`);
  await P.fill('#custom-in', '237'); await P.keyboard.press('Enter'); await P.waitForFunction(() => window.orbiflow.state().sig === '237'); await rest(P);
  w = await ribs(); s = await shares();
  ok((await state(P)).sig === '237' && w.every((x) => x > 0.02 && x < 0.05) && spread(s) < 3.4 && s.every((x) => x > 1.2), '237, tighter still: thin ribbons, and all three colours in sight', `(${w.map((x) => x.toFixed(3)).join(' ')}; ${pc(s)} %; it was 39.5 0.1 0.3)`);
  await go('k=33333', '33333');
  w = await ribs();
  ok(w.length === 5 && w.every((x) => Math.abs(x - 0.15) < 1e-9), 'a surface with room keeps its ribbons as they were (33333: 0.15 wide)', `(${w.map((x) => x.toFixed(3)).join(' ')})`);
  await go('k=3333', '3333');
  w = await ribs(); s = await shares();
  ok(w.every((x) => x > 0.13 && x <= 0.15) && spread(s) < 1.6, '3333 is all but as it was', `(${w.map((x) => x.toFixed(3)).join(' ')}; ${pc(s)} %)`);
  await go('k=2222', '2222');
  w = await ribs(); s = await shares();
  ok(w.length === 4 && w.every((x) => x > 0.03 && x < 0.15) && spread(s) < 2.2, 'the flat 2222 has the same rule: its blue ring no longer covers the others', `(${w.map((x) => x.toFixed(3)).join(' ')}; ${pc(s)} %; it was 14.3 8.0 7.6 3.6)`);
  await xc.close();
}, 12);

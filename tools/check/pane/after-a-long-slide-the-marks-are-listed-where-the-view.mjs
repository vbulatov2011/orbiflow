import path from 'node:path';
import { here, section, ok, open, rest } from '../harness.mjs';

// ---- after a long slide the marks, the cuts and the mirrors are listed where the view stands. Found Sat 12 Dec 2026
// behind two failing checks of the section above (oo and 33∗23: the slide came back, and the list of marks did not). A
// print the GPU draws by itself asks for no list while it moves or rests; the page then walks the tiles at rest, and
// where that walk moved their anchor the list went on in the coordinates of the one before. No way of a hand showed it
// (the scissors are not on the page while the pattern is, and by the Surface's tab the list is made anew), so the
// cutting is turned on here by the page's own switch: it then drew the old place's pattern over the new one's.
// Swept: every print the page lists, on four surfaces (cone points, handles alone, a mirror, a cusp).
section('after a long slide the marks are listed where the view stands, so the cutting draws the pattern once, in every print', async () => {
  const { decode } = await import(path.join(here, '..', 'src', 'model.js')), { scene: sceneOf } = await import(path.join(here, '..', 'src', 'pattern.js'));
  /** What a list has within r of the middle: the marked points, the cuts and mirrors, the cusps, each as a key and its numbers. */
  const near = (l, r) => [...l.cones.filter((c) => c.p[2] < Math.cosh(r)).map((c) => ['f' + c.f, ...c.p]), ...l.lines.filter((c) => Math.abs(c.n[2]) < Math.sinh(r / 2)).map((c) => ['l' + c.c, ...c.n]), ...l.ideal.filter((c) => c.X[2] < Math.exp(r) / 2).map((c) => ['i' + c.f, ...c.X])];
  /** How far the worst of `a` is from the nearest of `b` of its own kind (a line's normal may point either way). */
  const worst = (a, b) => { let w = 0; for (const q of a) { let best = Infinity; for (const r of b) if (r[0] === q[0]) best = Math.min(best, Math.hypot(q[1] - r[1], q[2] - r[2], q[3] - r[3]), q[0][0] === 'l' ? Math.hypot(q[1] + r[1], q[2] + r[2], q[3] + r[3]) : Infinity); w = Math.max(w, best); } return w; };
  for (const [what, k] of [['3333, cone points', '3333'], ['oo, handles alone', 'oo'], ['33∗23, with a mirror', '33*23'], ['23∞, with a cusp', '23i']]) {
    const { ctx: sc, page: P } = await open({ viewport: { width: 620, height: 700 } }, `k=${k}&print=chain`, true, true);
    await rest(P);
    const prints = await P.evaluate(() => [...new Set([...document.querySelectorAll('.print-opt[data-print]')].map((b) => b.dataset.print))]);
    const bad = []; let moved = 0, seen = 0;
    for (const print of prints) {
      await P.evaluate((p) => { window.orbiflow.setDecompose(false); window.orbiflow.setPrint(p); }, print);
      await P.waitForFunction((p) => window.orbiflow.state().print === p, print, { timeout: 8000 }).catch(() => {});
      await rest(P);
      const was = await P.evaluate(() => { window.orbiflow.scene(); const t = window.orbiflow.model()._tiler; return t ? t.anchorNo : -1; });
      await P.evaluate(() => window.orbiflow.goOn(true, 3.3, 3));
      await P.waitForFunction(() => !window.orbiflow.play(), null, { timeout: 30000 }); await rest(P);
      await P.waitForTimeout(700);                                          // (the walk at rest is made in a spare moment after it)
      const now = await P.evaluate(() => { const t = window.orbiflow.model()._tiler; return t ? t.anchorNo : -1; });
      await P.evaluate(() => window.orbiflow.setDecompose(true)); await rest(P);
      const got = await P.evaluate(() => ({ addr: window.orbiflow.state().address, ...((sc) => ({ cones: sc.cones.filter((c) => !c.port && !c.corner).map((c) => ({ f: c.f, p: [c.p[0], c.p[1], c.p[2]] })), lines: sc.lines.map((l) => ({ c: l.c, n: [l.n[0], l.n[1], l.n[2]] })), ideal: (sc.ideal || []).filter((c) => !c.tip).map((c) => ({ f: c.f, X: [c.X[0], c.X[1], c.X[2]] })) }))(window.orbiflow.scene()) }));
      const anew = sceneOf(decode(got.addr), 3.4, { cache: false });
      const w = Math.max(worst(near(got, 2.8), near(anew, 3.1)), worst(near(anew, 2.8), near(got, 3.1)));
      if (now !== was) moved++;
      seen += near(anew, 2.8).length;
      if (!(w < 1e-4)) bad.push(`${print}: ${w.toFixed(2)} off`);
    }
    ok(prints.length > 6 && !bad.length && moved > 0 && seen > prints.length, `${what}: slid 3.3 along and cut, in each print on the page's list the marks and the cuts stand where the view has them`, bad.length ? `(${bad.join('; ')})` : `(${prints.length} prints, ${seen} of them near the middle; in ${moved} of them the tiles had been walked anew meanwhile)`);
    await sc.close();
  }
}, 60);

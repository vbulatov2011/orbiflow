import { section, errors, ok, openBare, rest } from '../harness.mjs';

section('his note of Fri 11 Dec 2026, 18:08 (3∗3 with half a period on its mirror: "the blue jets are correctly offset but the orange jets are not"): round a corner no jet stands paired with a twin of another time or colour; the corner\'s jets of two kinds are apart, and take turns in plain sight', async () => {
  const err0 = errors.length;
  const desk = { viewport: { width: 1280, height: 800 }, colorScheme: 'dark' };
  // Every corner jet of the fluid's piece with the two nearest corner jets of its corner. (A jet of the piece
  // stands for all its images: by the piece's own symmetries, which cost nothing, and by slides of whole sides.) A
  // jet whose nearest neighbour is of another kind (another part of the period, another colour), and nearer than
  // the next one, runs beside it as one plume, whose two halves take turns unseen. Where a corner's jets of two
  // kinds stand evenly round it, a jet's two nearest are equally far.
  const ring = (pg) => pg.evaluate(() => {
    const j = window.orbiflow.jets(), t = window.orbiflow.tc();
    if (!j || !j.piece || !j.piece.syms.length) return null;
    const [e1, e2] = j.piece.sides, tiny = 1e-7 * Math.hypot(e1[0], e1[1]);
    const plane = (uv) => [uv[0] * e1[0] + uv[1] * e2[0], uv[0] * e1[1] + uv[1] * e2[1]];
    const images = (uv) => { const all = []; for (const s of j.piece.syms) for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) all.push(plane([s.M[0] * uv[0] + s.M[1] * uv[1] + s.t[0] + a, s.M[2] * uv[0] + s.M[3] * uv[1] + s.t[1] + b])); return all; };
    const corners = j.jets.filter((x) => x.kind === 'corner' && x.uv), kindOf = (x) => `${x.part || 0}/${x.hue || ''}`;
    const out = [];
    for (const x of corners) {
      const p = plane(x.uv), near = [];
      for (const y of corners) {
        if (y.f !== x.f) continue;
        for (const q of images(y.uv)) {
          const d = Math.hypot(q[0] - p[0], q[1] - p[1]);
          if (d < tiny || near.some((o) => Math.hypot(o.q[0] - q[0], o.q[1] - q[1]) < tiny)) continue;
          near.push({ d, q, other: kindOf(y) !== kindOf(x) });
        }
      }
      near.sort((u, v) => u.d - v.d);
      out.push({ f: x.f, order: x.order, kind: kindOf(x), d1: near[0].d, other1: near[0].other, d2: near[1].d, other2: near[1].other });
    }
    return { text: t ? t.text : '', index: t ? t.index : 0, jets: j.jets.length, corners: out, kinds: [...new Set(corners.map(kindOf))].length };
  });
  // [the address, what is asked of each corner (by its order): 'even' = two kinds, evenly round it; 'pairs' = it keeps its pairs, each pair of one kind]
  const cases = [
    ['k=3*3&print=jets&tc=t2.1.0&v=-1.6521265_0.3270302_0&eye=-1.708_0.032_1_-0.41', 'his view: 3∗3, half a period on the mirror', { 3: 'even' }],
    ['k=*333&print=jets&tc=t2.1.1.1', '∗333, half a period on every mirror', { 3: 'even' }],
    ['k=4*2&print=jets&tc=t2.1.0', '4∗2, half a period on the mirror', { 2: 'even' }],
    ['k=*632&print=jets&tc=t2.1.0.1', '∗632, half a period on two of its three mirrors', { 6: 'pairs', 3: 'even', 2: 'pairs' }],
    ['k=*442&print=jets&tc=t2.1.1.0', '∗442, half a period on two of its three mirrors', { 4: 'any', 2: 'pairs' }],
    ['k=*632&print=jets&tc=c2.1.0.1', '∗632, two colours, two of its three mirrors change them', { 6: 'pairs', 3: 'even', 2: 'pairs' }],
    ['k=3*3&print=jets&tc=t3.0.1', '3∗3, a third of the period on the turn and nothing on the mirror', { 3: 'pairs' }],
  ];
  for (const [hash, what, want] of cases) {
    const { ctx, page } = await openBare(desk, hash);
    await page.waitForFunction(() => { const fl = window.orbiflow.fluid(), j = window.orbiflow.jets(); return fl && fl.ready && j && j.jets.length > 0; }, null, { timeout: 20000 }).catch(() => null);
    await rest(page);
    const r = await ring(page);
    const twin = r ? r.corners.filter((c) => c.other1 && c.d2 > 1.06 * c.d1) : [];
    ok(!!r && r.corners.length > 0 && twin.length === 0,
      `${what}: no corner jet has for its nearest neighbour a lone twin of another kind`,
      r ? `(${r.text}; ${r.corners.length} corner jets of ${r.kinds} kinds; ${twin.length ? twin.slice(0, 3).map((c) => `order ${c.order}: its twin of another kind at ${c.d1.toFixed(4)}, the next at ${c.d2.toFixed(4)}`).join('; ') : 'none paired with another kind'})` : '(the jets say nothing of where they stand)');
    for (const [order, ask] of Object.entries(want)) {
      const mine = r ? r.corners.filter((c) => String(c.order) === String(order)) : [];
      if (ask === 'even') ok(mine.length > 0 && mine.every((c) => c.other1 && c.other2 && Math.abs(c.d2 - c.d1) <= 0.03 * c.d1),
        `${what}: a corner of order ${order} has its jets evenly round it, each between two of another kind`,
        `(${mine.length} jets; ${mine.slice(0, 2).map((c) => `${c.d1.toFixed(4)} and ${c.d2.toFixed(4)}`).join('; ')})`);
      else if (ask === 'pairs') ok(mine.length > 0 && mine.every((c) => !c.other1 && c.d2 > 1.3 * c.d1),
        `${what}: a corner of order ${order} keeps its pairs across the mirror that costs nothing, each pair of one kind`,
        `(${mine.length} jets; ${mine.slice(0, 2).map((c) => `its twin at ${c.d1.toFixed(4)}, the next at ${c.d2.toFixed(4)}${c.other1 ? ', of another kind' : ''}`).join('; ')})`);
    }
    await ctx.close();
  }
  ok(errors.length === err0, 'no error was logged', errors.slice(err0, err0 + 3).join(' | '));
}, 3);

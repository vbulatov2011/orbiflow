import { section, ok, waitFrames, open, rest } from '../harness.mjs';

// ---- dark
// ---- the catalog: the friezes' two trays (his note of Sun 6 Dec 2026, 22:03)
// "I'm looking at the expanded catalog section for the frieze groups, where I have all seven frieze groups in one
// plane, and the two groups, they have the same icon. Maybe create better icons." The friezes had no board of their
// own: their bag opens since his note of 06:56 that day, and its two trays were made up from the list's two families,
// each under the plain sign of nine dots. They are on a board now, sorted by their turn as the rosettes and the
// wallpapers are, under the marks those two kinds have for the same turns: the comma (no turn), the lens (a half).
section('his note of Sun 6 Dec 2026, 22:03: in the friezes\' open bag the two trays stand under two signs, the comma and the lens that the rosettes and the wallpapers have for the same turns; on no board of the catalog are two trays\' signs alike, by name or as painted', async () => {
  const still = async (pg) => { await pg.waitForFunction(() => document.getElementById('famous').getAnimations({ subtree: true }).length === 0 && !window.orbiflow.famous.state().slide.on && !window.orbiflow.famous.state().slide.ghosts, null, { timeout: 8000 }); await waitFrames(pg, 2); };
  // (what an open bag shows: each tray, its keys, and its sign by name and as it is painted: the sign's own picture
  // drawn again in black on a grid of 64 by 64, a 1 where there is ink)
  const board = (pg) => pg.evaluate(async () => {
    const d = document.getElementById('famous'), s = window.orbiflow.famous.state(), N = 64;
    const inkOf = (svg) => new Promise((res) => {
      const c = svg.cloneNode(true);
      c.setAttribute('xmlns', 'http://www.w3.org/2000/svg'); c.setAttribute('width', N); c.setAttribute('height', N); c.setAttribute('style', 'color:#000');
      const img = new Image();
      img.onload = () => { const cv = document.createElement('canvas'); cv.width = cv.height = N; const g = cv.getContext('2d'); g.drawImage(img, 0, 0, N, N); const a = g.getImageData(0, 0, N, N).data, m = []; for (let i = 0; i < N * N; i++) m.push(a[4 * i + 3] > 127 ? 1 : 0); res(m); };
      img.onerror = () => res(null);
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(c));
    });
    const trays = [];
    for (const x of d.querySelectorAll('.famous-tray')) {
      const mk = x.querySelector('.famous-mark'), svg = mk && mk.querySelector('svg'), m = mk ? mk.getBoundingClientRect() : null, g = svg ? svg.getBoundingClientRect() : null;
      trays.push({ id: x.dataset.tray, sign: x.dataset.sign, name: x.getAttribute('aria-label') || '', keys: [...x.querySelectorAll('.famous-tile')].map((k) => k.textContent.trim()), mark: m ? Math.round(Math.min(m.width, m.height) * 10) / 10 : 0, pic: g ? Math.round(Math.min(g.width, g.height) * 10) / 10 : 0, ink: svg ? await inkOf(svg) : null });
    }
    return { cat: s.cat, level: s.level, trays };
  });
  // (how unlike two signs are: of the places where either has ink, the part where only one of them has)
  const unlike = (a, b) => { let either = 0, one = 0; for (let i = 0; i < a.length; i++) { if (a[i] || b[i]) either++; if (a[i] !== b[i]) one++; } return either ? one / either : 0; };
  const inkSum = (m) => m.reduce((a, v) => a + v, 0);
  // (is there ink at the place (x, y) of the sign's square of 24?)
  const at = (m, x, y) => m[64 * Math.floor((y / 24) * 64) + Math.floor((x / 24) * 64)];
  for (const [what, view] of [['on a desk', { viewport: { width: 1280, height: 800 } }], ['on a phone', { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true }]]) {
    const { ctx, page: F } = await open(view, 'k=2222', true, true);
    await rest(F);
    await F.evaluate(() => { window.orbiflow.famous.go('friezes'); window.orbiflow.famous.open(); }); await still(F);
    const b = await board(F), t = b.trays;
    ok(b.cat === 'friezes' && b.level === 1 && t.map((x) => `${x.id}:${x.sign}:${x.keys.join(',')}`).join(' ') === 'none:turn1:∗∞∞,∞∗,∞∞,∞× half:turn2:∗22∞,2∗∞,22∞',
      `${what}: the friezes' open bag is two trays, by their turn: the four with none under the comma, the three with a half turn under the lens; a group with mirrors stands over its own rotations (∗∞∞ over ∞∞, ∞∗ over ∞×, ∗22∞ over 22∞)`, `(${t.map((x) => `${x.id} under ${x.sign}: ${x.keys.join(' ')}`).join('; ')})`);
    ok(t.length === 2 && t[0].name === 'No turn: 4 groups' && t[1].name === 'A half turn: 3 groups', `${what}: and each is named for a reader by its turn`, `("${t.map((x) => x.name).join('", "')}")`);
    const ink = t.map((x) => x.ink);
    if (ink.length === 2 && ink.every(Boolean)) {
      const u = unlike(ink[0], ink[1]), n = ink.map(inkSum);
      // (a half turn about the sign's middle: the lens comes back, the comma does not)
      const turned = (m) => m.map((_, i) => m[64 * 64 - 1 - i]);
      const back = ink.map((m) => unlike(m, turned(m)));
      ok(u > 0.2 && n.every((v) => v > 0.07 * 4096 && v < 0.4 * 4096), `${what}: the two signs are two pictures (he had the nine dots on both)`, `(of the ink either has, ${(100 * u).toFixed(0)} % is on one alone; ink on ${n.map((v) => (100 * v / 4096).toFixed(0) + ' %').join(' and ')} of the square)`);
      // (filled, as the marks of the turns are: ink at the middle of the comma's head, 11.9 across and 9.3 down in
      // the sign's square of 24, and at the middle of the lens; none in a corner)
      ok(at(ink[0], 11.9, 9.3) === 1 && at(ink[1], 12, 12) === 1 && at(ink[0], 3, 3) === 0 && at(ink[1], 3, 3) === 0 && at(ink[1], 4, 12) === 0, `${what}: the marks are filled, not outlines`, `(ink at the middle of the comma's head: ${at(ink[0], 11.9, 9.3)}; of the lens: ${at(ink[1], 12, 12)})`);
      ok(back[1] < 0.12 && back[0] > 0.4, `${what}: and they are what they stand for: half a turn about the sign's middle brings the lens back, and not the comma`, `(turned, the comma differs from itself on ${(100 * back[0]).toFixed(0)} % of its ink, the lens on ${(100 * back[1]).toFixed(0)} %)`);
    } else ok(false, `${what}: the two signs are two pictures`, `(${ink.length} signs, ${ink.filter(Boolean).length} of them painted)`);
    ok(t.every((x) => x.mark >= 37 && x.mark <= 39 && x.pic > 24 && x.pic < 29), `${what}: each sign is on its tray's disc, as large as the other boards' signs`, `(discs of ${t.map((x) => x.mark).join(', ')} px, pictures of ${t.map((x) => x.pic).join(', ')} px)`);
    // every board of the catalog: a sign to a tray, no two alike; and the same turn has the same mark on the three flat kinds
    const all = [], flat = {};
    for (const cat of ['spherical', 'rosettes', 'friezes', 'wallpapers', 'hyperbolic-triangles', 'modular-cusped', 'funnels-schottky', 'surfaces-moduli']) {
      await F.evaluate((c) => window.orbiflow.famous.go(c), cat); await still(F);
      const bb = await board(F);
      let least = 1, pair = '';
      for (let i = 0; i < bb.trays.length; i++) for (let j = i + 1; j < bb.trays.length; j++) {
        const u = bb.trays[i].ink && bb.trays[j].ink ? unlike(bb.trays[i].ink, bb.trays[j].ink) : 0;
        if (u < least) { least = u; pair = bb.trays[i].sign + ' and ' + bb.trays[j].sign; }
      }
      all.push({ cat, at: bb.cat, n: bb.trays.length, signs: bb.trays.map((x) => x.sign), least, pair });
      if (cat === 'rosettes' || cat === 'friezes' || cat === 'wallpapers') flat[cat] = bb.trays;
    }
    ok(all.every((a) => a.at === a.cat && a.n >= 2 && new Set(a.signs).size === a.n && !a.signs.includes('dots') && a.least > 0.1), `${what}: on each of the eight boards every tray has a sign of its own, none the plain dots, and no two signs of a board are alike as painted`, `(${all.map((a) => `${a.cat}: ${a.n} trays, the two most alike ${a.pair} at ${(100 * a.least).toFixed(0)} %`).join('; ')})`);
    {
      // (a tray of the friezes, and the tray of the rosettes and of the wallpapers that is named as it is)
      const turnOf = (x) => x.name.replace(/: \d+ groups?$/, '');
      const pairs = [];
      for (const x of flat.friezes || []) for (const kind of ['rosettes', 'wallpapers']) {
        const y = (flat[kind] || []).find((z) => turnOf(z) === turnOf(x));
        pairs.push({ turn: turnOf(x), kind, found: !!y, same: !!y && y.sign === x.sign && !!y.ink && !!x.ink && unlike(x.ink, y.ink) === 0 });
      }
      ok(pairs.length === 4 && pairs.every((p) => p.found && p.same), `${what}: the same turn has the same mark on the three flat kinds: the friezes' comma and lens are the rosettes' and the wallpapers'`, `(${pairs.map((p) => `${p.turn}, ${p.kind}: ${p.found ? (p.same ? 'the same' : 'another') : 'no such tray'}`).join('; ')})`);
    }
    await ctx.close();
  }
}, 5);

import { section, ok, open } from '../harness.mjs';

// ---- sparks in the Jets (his ask of Sat 5 Dec 2026, with a picture of Pavel Dobryakov's fluid: "there's also some
// bright dots that are going in addition to just the regular streams")
section('Jets: sparks in a flash', async () => {
  const upJ = (pg, sig) => pg.waitForFunction((sig) => { const s = window.orbiflow.state(), fl = window.orbiflow.fluid(); return (!sig || s.sig === sig) && s.print === 'jets' && fl.ready && fl.active && !s.moving && !!window.orbiflow.jets(); }, sig || '');
  const go = async (pg, hash) => { await pg.evaluate(([h]) => { location.hash = h; }, [hash]); await upJ(pg); };
  const sparks = (pg) => pg.evaluate(() => window.orbiflow.fluid().sparks);
  // (on until at least so many are in flight, a third of a second at a time)
  const until = async (pg, least) => { let s = await sparks(pg); for (let k = 0; k < 90 && s.alive < least; k++) { await pg.evaluate(() => window.orbiflow.jetsStep(20)); s = await sparks(pg); } return s; };
  // one state of the fluid drawn twice, with the sparks and without them: where the two pictures differ, a spark is
  const pair = (pg) => pg.evaluate(() => {
    const a = window.orbiflow.shot();
    window.orbiflow.jetsTune({ sparks: { show: 0 } });
    const b = window.orbiflow.shot();
    const look = window.orbiflow.jetsTune({ sparks: { show: 1 } }).sparks;
    const A = a.data, B = b.data, same = A.length === B.length;
    let n = 0, lit = 0, deep = 0;
    for (let i = 0; i < A.length && same; i += 4) {
      const la = A[i] + A[i + 1] + A[i + 2], lb = B[i] + B[i + 1] + B[i + 2];
      n++;
      if (la > lb + 90) lit++; else if (la < lb - 90) deep++;
    }
    const s = window.orbiflow.fluid().sparks;
    return { same, n, lit, deep, litPct: (100 * lit) / Math.max(1, n), deepPct: (100 * deep) / Math.max(1, n), alive: s.alive, born: s.born, isLit: s.lit, show: look.show };
  });
  const says = (p) => `${p.alive} in flight; ${p.lit} px of ${p.n} lighter with them (${p.litPct.toFixed(2)} %), ${p.deep} darker (${p.deepPct.toFixed(2)} %)`;
  const night = { viewport: { width: 1100, height: 900 }, colorScheme: 'dark' };
  const { ctx: gc, page: G } = await open(night, 'k=3333&print=jets', true, true);
  await upJ(G);
  const t0 = await G.evaluate(() => ({ on: window.orbiflow.fluid().sparks.on, born: window.orbiflow.fluid().sparks.born, t: window.orbiflow.jetsTune() }));
  await G.evaluate(() => window.orbiflow.jetsStep(600));
  const s1 = await until(G, 12);
  ok(t0.on && t0.t.jets.sparks > 0 && t0.t.sparks && t0.t.sparks.show === 1 && s1.born >= t0.born + 40 && s1.alive >= 12 && s1.lit, '3333 at night: in ten seconds of the Jets a good many sparks are thrown, and at some time a dozen are in flight at once', `(${s1.born - t0.born} thrown, ${s1.alive} in flight)`);
  const p1 = await pair(G);
  ok(p1.same && p1.show === 1 && p1.alive >= 6 && p1.litPct > 0.01 && p1.litPct < 4 && p1.deepPct < 0.01, 'the same state drawn with them and without: with them some of the picture is lighter, in small places (they are dots, not a wash), and none of it darker', `(${says(p1)})`);
  // (none where they are turned off; those in flight live out their time)
  // (counted from the moment the rates are set, in the page itself: the page goes on by itself between two questions
  // put to it, and on a machine with much to do it threw a few in that time)
  // (the specks are put out for this, and asked for again after it: with them afloat the layer stays lit)
  const b0 = await G.evaluate(() => { window.__specksWere = window.orbiflow.jetsTune().jets.specks; window.orbiflow.jetsTune({ jets: { sparks: 0, sparkWell: 0, specks: 0 } }); const born = window.orbiflow.fluid().sparks.born; window.orbiflow.jetsStep(420); return born; });
  const s2 = await sparks(G);
  ok(s2.born === b0 && s2.alive === 0 && !s2.lit, 'with their two rates at nothing no spark is thrown in seven seconds, and the last of them is gone', `(${s2.born - b0} thrown, ${s2.alive} in flight)`);
  await G.evaluate(() => window.orbiflow.jetsTune({ jets: { sparks: 60, sparkWell: 16, specks: window.__specksWere } }));
  // (the even look has none)
  await G.evaluate(() => window.orbiflow.setJetsLook('fill'));
  await G.waitForFunction(() => window.orbiflow.state().jetsLook === 'fill');
  const b1 = (await sparks(G)).born;
  await G.evaluate(() => window.orbiflow.jetsStep(600));
  const s3 = await sparks(G);
  ok(s3.born === b1 && s3.alive === 0, 'the even look has none: ten seconds of it throw no spark', `(${s3.born - b1} thrown)`);
  await G.evaluate(() => window.orbiflow.setJetsLook('glow'));
  await G.waitForFunction(() => window.orbiflow.state().jetsLook === 'glow');
  // (other surfaces: a flat one, mirrors, a strip, a cusp; and none on a sphere)
  let bad = '', list = '';
  for (const sig of ['2222', '*632', '22i', '23i']) {
    await go(G, `k=${sig}&print=jets`);
    const b = (await sparks(G)).born;
    await G.evaluate(() => window.orbiflow.jetsStep(600));
    const s = await until(G, 6), p = await pair(G), lost = await G.evaluate(() => window.orbiflow.fluid().lost);
    list += ` ${sig}: ${s.born - b} thrown, ${says(p)};`;
    if (!(!lost && s.born >= b + 15 && p.same && p.litPct > 0.004 && p.litPct < 5 && p.deepPct < 0.01)) bad += ` ${sig}: ${s.born - b} thrown, ${says(p)}, lost ${lost};`;
  }
  ok(!bad, 'on the flat 2222, the kaleidoscope ∗632, the strip 22∞ and the cusped 23∞ it is the same: sparks are thrown, and the picture is lighter where they are', bad || `(${list})`);
  await go(G, 'k=2*2&print=jets');
  const b2 = (await sparks(G)).born;
  await G.evaluate(() => window.orbiflow.jetsStep(600));
  const s4 = await sparks(G);
  ok(s4.born === b2 && s4.alive === 0 && !s4.lit, 'a sphere has none yet: ten seconds of the Jets on 2∗2 throw no spark', `(${s4.born - b2} thrown)`);
  await gc.close();
  // (by day a spark is a drop of its jet's ink: darker than the ground it flies over, never lighter)
  const { ctx: dc, page: D } = await open({ viewport: { width: 1100, height: 900 }, colorScheme: 'light' }, 'k=3333&print=jets&theme=light', true, true);
  await upJ(D);
  await D.evaluate(() => window.orbiflow.jetsStep(600));
  await until(D, 12);
  const pd = await pair(D), dayTune = await D.evaluate(() => window.orbiflow.jetsTune().jets.sparkDay);
  ok(dayTune === 1 && pd.same && pd.alive >= 6 && pd.deepPct > 0.01 && pd.deepPct < 4 && pd.litPct < 0.01, 'by day a spark is a drop of its jet\'s ink: with them some of the picture is darker, in small places, and none of it lighter', `(${says(pd)})`);
  await dc.close();
  // (at the lowest level of quality there are none: a step of the ink is about a fifth dearer with them)
  const { ctx: lc, page: L } = await open(night, 'k=3333&print=jets&tier=2', true, true);
  await upJ(L);
  const l0 = await L.evaluate(() => ({ born: window.orbiflow.fluid().sparks.born, q: window.orbiflow.state().quality }));
  await L.evaluate(() => window.orbiflow.jetsStep(600));
  const l1 = await L.evaluate(() => ({ s: window.orbiflow.fluid().sparks, off: window.orbiflow.jetsTune().jets.sparkOff, flash: window.orbiflow.jetsTune().jets.flash }));
  ok(l0.q === 'low' && l1.off === 1 && l1.flash > 0 && l1.s.born === l0.born && l1.s.alive === 0 && !l1.s.lit, 'held at the lowest level of quality by tier=2 in its address, the Jets still flash and throw no spark: ten seconds of them', `(${l0.q} quality; ${l1.s.born - l0.born} thrown)`);
  await lc.close();
  // (n-1213-092901: painting on 3333, *642, 442 Jets keeps the painted dye color readable behind toned sparkles in dark & light)
  const paintCheck = async (sig, theme) => {
    const isDark = theme === 'dark';
    const { ctx: pc, page: P } = await open({ viewport: { width: 1100, height: 900 }, colorScheme: theme }, `k=${sig}&print=jets${isDark ? '' : '&theme=light'}`, true, true);
    await upJ(P, sig);
    await P.evaluate(() => { window.orbiflow.jetsStep(150); window.orbiflow.setFluidMode('draw'); });
    const pt = await P.evaluate((dark) => {
      const sh = window.orbiflow.shot(), r = document.getElementById('c2').getBoundingClientRect();
      const w = sh.w, h = sh.data.length / (4 * w);
      let best = -1, bx = w / 2, by = h / 2;
      for (let y = Math.round(h * 0.25); y < h * 0.75; y += 8) for (let x = Math.round(w * 0.25); x < w * 0.75; x += 8) {
        const i = 4 * (y * w + x), R = sh.data[i], G = sh.data[i + 1], B = sh.data[i + 2];
        const sat = Math.max(R, G, B) - Math.min(R, G, B), lum = 0.299 * R + 0.587 * G + 0.114 * B;
        const sc = dark ? sat + 0.6 * lum : sat * 1.4 + 0.5 * (255 - lum);
        if (sc > best) { best = sc; bx = x; by = y; }
      }
      return { x: r.left + (bx / w) * r.width, y: r.top + (by / h) * r.height, cx: r.left + r.width * 0.5, cy: r.top + r.height * 0.5 };
    }, isDark);
    const born0 = (await sparks(P)).born;
    await P.mouse.move(pt.x, pt.y);
    await P.mouse.down();
    for (let i = 1; i <= 14; i++) await P.mouse.move(pt.x + ((pt.cx - pt.x) * i) / 14, pt.y + ((pt.cy - pt.y) * i) / 14);
    await P.mouse.up();
    await P.evaluate(() => window.orbiflow.jetsStep(2));
    const res = await P.evaluate(() => {
      const a = window.orbiflow.shot();
      window.orbiflow.jetsTune({ sparks: { show: 0 } });
      const b = window.orbiflow.shot();
      window.orbiflow.jetsTune({ sparks: { show: 1 } });
      const A = a.data, B = b.data, n = A.length / 4;
      let lit = 0, deep = 0, blown = 0;
      for (let i = 0; i < A.length; i += 4) {
        const la = A[i] + A[i + 1] + A[i + 2], lb = B[i] + B[i + 1] + B[i + 2];
        if (la > lb + 90) { lit++; if (Math.min(A[i], A[i + 1], A[i + 2]) > 240 && Math.min(B[i], B[i + 1], B[i + 2]) <= 230) blown++; }
        else if (la < lb - 90) deep++;
      }
      const fl = window.orbiflow.fluid().sparks;
      return { born: fl.born, alive: fl.alive, litPct: (100 * lit) / n, deepPct: (100 * deep) / n, blownPct: (100 * blown) / n };
    });
    await pc.close();
    return { sig, theme, born: res.born - born0, ...res };
  };
  const painted = [];
  for (const [sig, theme] of [['3333', 'dark'], ['3333', 'light'], ['*642', 'dark'], ['442', 'dark']]) painted.push(await paintCheck(sig, theme));
  const badPaint = painted.filter((r) => !(r.born > 5 && r.alive > 0 && (r.theme === 'dark' ? (r.litPct > 0.004 && r.litPct < 2.0 && r.blownPct < 0.05) : (r.deepPct > 0.004 && r.deepPct < 2.0 && r.litPct < 0.01))));
  ok(badPaint.length === 0, 'painting on 3333, ∗642 and 442 Jets keeps the painted dye readable behind toned sparkles without whiteout in dark and light themes',
    `(${painted.map((r) => `${r.sig}/${r.theme}: lit ${r.litPct.toFixed(3)}%, deep ${r.deepPct.toFixed(3)}%, blown ${r.blownPct.toFixed(3)}%`).join('; ')})`);
}, 30);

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
}, 30);

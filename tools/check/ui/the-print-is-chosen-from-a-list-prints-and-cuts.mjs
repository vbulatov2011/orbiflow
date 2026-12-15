import {
  section, ok, waitFrames, settled, open, state, pickPrint, entryOf, checkedPrint, rest, snap, diff, inked, setRange,
} from '../harness.mjs';

// ---- the print is chosen from a list
section('the print is chosen from a list: prints and cuts', async () => {
  const { ctx: lc, page: L } = await open({ viewport: { width: 1280, height: 900 } }, 'k=2345', true);
  const ls = await state(L);
  const kinds = ls.prints || [];
  const names = await L.locator('#print-menu .print-opt .print-name').allTextContents(), values = await L.evaluate(() => [...document.querySelectorAll('#print-menu .print-opt')].map((x) => x.dataset.print));
  ok(ls.print === 'chain' && (await checkedPrint(L)) === 'chain' && names[values.indexOf('chain')] === 'Voronoi' && kinds[0] === 'chain' && kinds.includes('commas') && names.includes('Weave') && ['weave', 'pebbles', 'rings', 'ripples'].every((k) => kinds.includes(k)), 'the head of the picture names its print, "Voronoi", and the icon opens a menu; the page can still draw rings and ripples', `(${names.join(', ')})`);
  ok(values.join() === 'jets,chain,scrolls,drops,weave,pebbles,waves,clocks,draw' && ls.listed.join() === values.join() && (await L.getAttribute('#print-pick', 'aria-label')), 'the list holds nine prints, the Jets at its head and at its foot the Ripples, which came on Wed 9 Dec 2026, the Clocks, which came on Fri 11 Dec, and Draw, which came on Sun 13 Dec (the Geodesics came with the Ripples and left it on Fri 11 Dec: "I can get rid of the geodesics. Geodesics looks kind of weird"; Rings and Ripples left it on 2 Dec; Kagome came after the Weave on 3 Dec and went under the Weave\'s entry on 6 Dec; the Jets came on 4 Dec and went to its head on 5 Dec, when the Fluid left it; Scrolls, Pinwheels and the edged Commas took the place of the commas on 6 Dec, and the Pinwheels left it that afternoon: "Get rid of the pinwheels category. It\'s not that informative"), and says what it is to a screen reader', `(${values.join(', ')})`);
  let allDrawn = true, why = '';
  const glUsed = {};
  for (const k of kinds) {
    await pickPrint(L, k); await L.waitForFunction((k) => window.orbiflow.state().print === k && !window.orbiflow.state().moving, k); await waitFrames(L, 2);
    // (Jets opens on a clean ground and its jets come up from nothing: two seconds of them before the picture is taken)
    if (k === 'jets') { await L.waitForFunction(() => window.orbiflow.fluid().ready && !!window.orbiflow.jets()); await L.evaluate(() => window.orbiflow.jetsStep(120)); await waitFrames(L, 2); }
    // (and the Ripples, which have a renderer of their own: two seconds on, the first pebble's rings are well out)
    if (k === 'waves') { await L.waitForFunction(() => !!window.orbiflow.waves().on); await L.evaluate(() => window.orbiflow.jetsStep(120)); await waitFrames(L, 2); }
    // Sample Clocks partway through the fill. At full fill they match Scrolls by design.
    if (k === 'clocks') await L.evaluate(() => window.orbiflow.clocks(0.25));
    await snap(L, 'pr_' + k);
    if (k === 'clocks') await L.evaluate(() => window.orbiflow.clocks(null));
    const s = await state(L), good = s.print === k && new RegExp('&print=' + k + '(&|$)').test(s.address) && (k === 'commas' || !s.pane) && (await inked(L, 'c2')) > 6 && (await checkedPrint(L)) === entryOf(k);
    glUsed[k] = !!s.chainGL;
    if (!good) { allDrawn = false; why += ` ${k}: ${s.print}, ${s.address}`; }
  }
  ok(allDrawn, 'every print, chosen from the list (the two weaves by name: one entry holds both), is drawn, and the address names it (the chainmail too, since Sat 5 Dec 2026)', why);
  ok(!glUsed.chain || (glUsed.rings && glUsed.pebbles && glUsed.ripples && glUsed.weave && !glUsed.commas), 'rings, pebbles, ripples and the weave share WebGL2 rendering with chainmail while pane-drawn commas stay off chain-gl', `(chain=${glUsed.chain}, rings=${glUsed.rings}, pebbles=${glUsed.pebbles}, ripples=${glUsed.ripples}, weave=${glUsed.weave}, commas=${glUsed.commas})`);
  let least = 1, which = '';
  for (let i = 0; i < kinds.length; i++) for (let j = i + 1; j < kinds.length; j++) { const d = await diff(L, 'pr_' + kinds[i], 'pr_' + kinds[j]); if (d < least) { least = d; which = kinds[i] + ' and ' + kinds[j]; } }
  ok(least > 0.03, 'no two prints draw the same picture', `(the two most alike, ${which}: ${(least * 100).toFixed(1)} % of the pixels differ)`);
  // (the prints that stand still: the Fluid, the Jets, the Ripples and the Clocks are never the same picture twice.
  // Draw's wheels and balls are held at one moment for it: what he drew is to stay where it is under a Cut.)
  for (const k of kinds.filter((x) => x !== 'commas' && x !== 'fluid' && x !== 'jets' && x !== 'waves' && x !== 'clocks')) {
    await L.click('#startover'); await L.waitForFunction(() => window.orbiflow.state().cuts.length === 0 && !window.orbiflow.state().moving);
    await pickPrint(L, k); await L.waitForFunction((k) => window.orbiflow.state().print === k && !window.orbiflow.state().moving, k);
    if (k === 'draw') { await L.evaluate(() => window.orbiflow.draw(0.25)); await waitFrames(L, 2); }
    // (the pointer is taken off the picture: the list is a row longer since the Clocks came, and where the pointer is
    // left after a choice it may now rest on a figure, which the page then marks)
    await L.mouse.move(4, 4); await waitFrames(L, 3);
    await snap(L, 'k0');
    await L.evaluate(() => window.orbiflow.choose({ f: 0 })); await waitFrames(L, 2);
    await snap(L, 'k0s');
    const marked = await diff(L, 'k0', 'k0s');
    await L.evaluate(() => { window.orbiflow.choose({ f: 3 }); window.orbiflow.cut(); }); await rest(L);
    await L.evaluate(() => window.orbiflow.choose(null)); await waitFrames(L, 2);
    await snap(L, 'k1');
    const moved = await diff(L, 'k0', 'k1');
    await setRange(L, 1, 0.22); await settled(L); await waitFrames(L, 2);
    await snap(L, 'k2');
    const twisted = await diff(L, 'k1', 'k2');
    ok((await state(L)).cuts.length === 1 && moved < 0.003 && marked > 0.001 && twisted > 0.004, `${k}: a Cut does not move it, a Twist does, and a feature that is chosen is marked in it`, `(after the Cut ${(moved * 100).toFixed(3)} % of the pixels differ; with P chosen ${(marked * 100).toFixed(2)} %; after the Twist ${(twisted * 100).toFixed(1)} %)`);
    if (k === 'draw') await L.evaluate(() => window.orbiflow.draw(null));
  }
  {
    let bad = '';
    for (const sig of ['2222', 'o33', '23i', '333*', '22*i']) for (const k of kinds.filter((x) => x !== 'commas' && x !== 'chain')) {
      await L.evaluate((h) => { location.hash = h; }, `k=${sig}&print=${k}`);
      await L.waitForFunction(([sig, k]) => { const s = window.orbiflow.state(); return s.sig.replace(/∞/g, 'i').replace(/∗/g, '*') === sig && s.print === k && !s.moving; }, [sig, k]);
      await waitFrames(L, 2);
      const s = await state(L), ink = await inked(L, 'c2');
      if (!(s.print === k && ink > 6 && !s.pane)) bad += ` ${sig} in ${k}: ${s.print}, ${ink} inks`;
    }
    ok(!bad, 'every print draws the other kinds of surface too: 2222, a handle, a cusp, a mirror, a corner at infinity', bad);
  }
  await lc.close();
}, 24);

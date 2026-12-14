import { base, section, ok, waitFrames, settled, open, state, pick, snap, diff, inked, setRange } from '../harness.mjs';

section('mirrors + handles (his ask, Sun 29 Nov 2026: "Extend this visualizer to support handles (o)")', async () => {
  const { ctx, page } = await open({ viewport: { width: 1440, height: 900 } });
  let st;
  // ---- mirrors (the same ask: "also support handles and mirrors")
  await page.fill('#custom-in', '333*'); await page.waitForFunction(() => window.orbiflow.state().sig === '333*'); await waitFrames(page, 2);
  st = await state(page);
  ok(st.sig === '333*' && st.feats.join() === 'f0,f1,f2,c1' && st.cuts.length === 1 && st.cuts[0].mir === 0, 'typing 333* opens it: three cone points and a mirror, which is a feature');
  ok((await page.locator('.feat').allTextContents()).join(' ') === 'P3 Q3 R3 ∗' && (await page.locator('.card input[type=range]').count()) === 1 && (await page.locator('.card .join').count()) === 0, 'the mirror has a chip and a card with a Length and nothing else');
  ok(await page.evaluate(() => { const sc = window.orbiflow.scene(); return sc.lines.filter((l) => l.mirror).length >= 2 && window.orbiflow.stage.pose.pieces[0].ends.some((e) => e.kind === 'mirror'); }), 'its lines are in the pattern, and it is a neck that ends in glass on the surface');
  await pick(page, '333*'); await settled(page);
  for (let i = 0; i < 3; i++) { await snap(page, 'warm'); await waitFrames(page, 2); }
  await snap(page, 'm0');
  {
    // a tap on the mirror's rim on the surface chooses it
    const at = await page.evaluate(() => { const S = window.orbiflow.stage, r = S.canvas.getBoundingClientRect(), e = S.pose.pieces[0].ends.find((q) => q.kind === 'mirror'), q = S.project(e.rimC); return [r.left + q.x, r.top + q.y]; });
    await page.mouse.click(at[0], at[1]);
    ok((await state(page)).sel.join() === 'c1', 'a tap on the mirror\'s rim chooses the mirror');
  }
  await page.click('.feat[data-key="f0"]');
  st = await state(page);
  ok(st.sel.join() === 'c1,f0' && st.canCut, 'a mirror and a cone point can be cut off together');
  await page.click('#cut'); await settled(page);
  st = await state(page);
  ok(st.cuts.length === 2 && st.pieces.length === 2 && st.cuts[1].sides.map((x) => x.join()).sort().join('|') === 'f0,c1|f1,f2', 'the cut parts P and the mirror from Q and R');
  await page.evaluate(() => window.orbiflow.choose(null)); await waitFrames(page, 2);
  await snap(page, 'm1');
  ok((await diff(page, 'm0', 'm1')) < 0.002, 'and has not moved the pattern', `(${((await diff(page, 'm0', 'm1')) * 100).toFixed(3)} %)`);
  await setRange(page, 0, 3.4); await waitFrames(page, 2);
  await snap(page, 'm2');
  ok(Math.abs((await state(page)).cuts[0].len - 3.4) < 1e-9 && (await diff(page, 'm1', 'm2')) > 0.01, 'the mirror\'s Length changes the pattern');
  // ---- handles (his ask, Sun 29 Nov 2026: "Extend this visualizer to support handles (o)")
  await page.fill('#custom-in', 'o33'); await page.waitForFunction(() => window.orbiflow.state().sig === 'o33'); await waitFrames(page, 2);
  st = await state(page);
  ok(st.sig === 'o33' && st.feats.join() === 'f0,f1,c1-,c1+' && st.pieces.length === 1 && st.cuts.length === 1 && st.cuts[0].o === 0, 'typing o33 opens it: two cone points and the two ends of a handle, its waist a cut that is there');
  ok((await page.locator('.feat').count()) === 4 && (await page.locator('.feat[data-key="c1-"]').textContent()) === 'o⁻' && (await page.locator('.card').count()) === 1 && (await page.locator('.card .join').count()) === 0, 'chips for o⁻ and o⁺; the handle has its card (Length, Twist) and no Join');
  ok(await page.evaluate(() => { const P = window.orbiflow.stage.pose; return P.tubes.length === 1 && P.pieces.length === 1 && P.pieces[0].ends.filter((e) => e.kind === 'port').length === 2; }), 'the figure has the handle as a tube between two ports of the one ball');
  await pick(page, 'o33'); await settled(page);
  for (let i = 0; i < 3; i++) { await snap(page, 'warm'); await waitFrames(page, 2); }
  await snap(page, 'h0');
  // a tap on one half of the tube chooses that end of the handle
  {
    const at = await page.evaluate(() => { const S = window.orbiflow.stage, r = S.canvas.getBoundingClientRect(), t = S.pose.tubes[0], q = S.project(t.path[8]); return [r.left + q.x, r.top + q.y]; });
    await page.mouse.click(at[0], at[1]);
    ok((await state(page)).sel.join() === 'c1-', 'a tap on the tube near o⁻ chooses that end of the handle');
  }
  await page.click('.feat[data-key="c1+"]');
  st = await state(page);
  ok(st.sel.join() === 'c1-,c1+' && st.canCut && /3\.60 long/.test(await page.textContent('#sub3')), 'both ends chosen: Cut is ready (round the handle, 3.60 long)');
  await page.click('#cut'); await settled(page);
  st = await state(page);
  ok(st.cuts.length === 2 && st.pieces.length === 2 && await page.evaluate(() => { const t = window.orbiflow.stage.pose.tubes[0]; return t.a.piece === t.b.piece; }), 'the cut round the handle: two pieces, the handle whole on one of them');
  await page.evaluate(() => window.orbiflow.choose(null)); await waitFrames(page, 2);
  await snap(page, 'h1');
  ok((await diff(page, 'h0', 'h1')) < 0.002, 'and the pattern has not moved', `(${((await diff(page, 'h0', 'h1')) * 100).toFixed(3)} %)`);
  await page.click('#startover'); await settled(page);
  await page.click('.feat[data-key="c1-"]'); await page.click('.feat[data-key="f0"]');
  await page.click('#cut'); await settled(page);
  st = await state(page);
  ok(st.cuts.length === 2 && st.cuts[1].sides.map((x) => x.join()).sort().join('|') === 'f0,c1-|f1,c1+' && await page.evaluate(() => { const t = window.orbiflow.stage.pose.tubes[0]; return t.a.piece !== t.b.piece; }), 'a cut round o⁻ and P: the handle now runs from one piece to the other');
  await page.evaluate(() => window.orbiflow.choose(null)); await waitFrames(page, 2);
  await snap(page, 'h2');
  ok((await diff(page, 'h0', 'h2')) < 0.002, 'and that cut has not moved the pattern either (its coordinates were read afresh)', `(${((await diff(page, 'h0', 'h2')) * 100).toFixed(3)} %)`);
  {
    // the handle's own Twist: the pattern slides along the waist, no piece of the figure moves
    const c0 = await page.evaluate(() => window.orbiflow.stage.pose.pieces.map((p) => p.c));
    await setRange(page, 1, 0.3); await waitFrames(page, 2);
    await snap(page, 'h3');
    const c1 = await page.evaluate(() => window.orbiflow.stage.pose.pieces.map((p) => p.c));
    ok(Math.abs((await state(page)).cuts[0].tw - 0.3) < 1e-9 && (await diff(page, 'h2', 'h3')) > 0.0003 && JSON.stringify(c0) === JSON.stringify(c1), 'the handle\'s Twist changes the pattern (beyond its waist) and moves no piece of the figure');
    const addrH = (await state(page)).address;
    ok(/^k=o33&p=/.test(addrH) && /_o0/.test(addrH), 'the address says which cut is the handle\'s waist');
    await page.goto(base + '#' + addrH, { waitUntil: 'load' }); await page.reload({ waitUntil: 'load' });
    await page.waitForFunction(() => window.orbiflow && window.orbiflow.state); await waitFrames(page, 2);
    st = await state(page);
    ok(st.sig === 'o33' && st.cuts.length === 2 && Math.abs(st.cuts[0].tw - 0.3) < 1e-4 && st.pieces.length === 2, 'and brings the handle, its twist and the cut back');
  }
  await pick(page, 'oo'); await page.waitForFunction(() => window.orbiflow.state().sig === 'oo'); await waitFrames(page, 2);
  st = await state(page);
  ok(st.sig === 'oo' && st.feats.length === 4 && (await page.locator('.feat').allTextContents()).join(' ') === 'o₁⁻ o₁⁺ o₂⁻ o₂⁺' && !(await page.isDisabled('#print-pick')), 'oo: two handles, four ends named o₁⁻ o₁⁺ o₂⁻ o₂⁺ (no cone points; the chainmail can be chosen all the same: every end has its rim)');
  ok((await inked(page, 'c2')) > 8, 'its pattern is painted: a comma for every end of a handle, riding on the waist');
  await page.evaluate(() => { window.orbiflow.choose({ c: 1, s: 1 }); window.orbiflow.choose({ c: 2, s: 0 }); window.orbiflow.cut(); }); await settled(page);
  st = await state(page);
  ok(st.cuts.length === 3 && st.pieces.length === 2 && await page.evaluate(() => window.orbiflow.stage.pose.tubes.every((t) => t.a.piece !== t.b.piece)), 'a cut round one end of each: two pairs of pants joined by the cut and by both handles');
  await ctx.close();
});

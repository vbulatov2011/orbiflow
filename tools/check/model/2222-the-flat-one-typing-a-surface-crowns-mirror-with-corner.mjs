import {
  section, ok, waitFrames, settled, open, state, rest, pick, snap, diff, spikeDirs, turned, named, setRange,
} from '../harness.mjs';

section('2222, the flat one + typing a surface + crowns ("mirror with corner points is a crown")', async () => {
  const { ctx, page } = await open({ viewport: { width: 1440, height: 900 } });
  await pick(page, '2222');
  await page.waitForFunction(() => window.orbiflow.state().sig === '2222');
  await waitFrames(page, 2);
  let st = await state(page);
  ok(st.kind === 'E' && !(await page.$('#sub2')) && !(await page.$('.pane-title')), '2222 is flat: its pattern lies in the plane (no line over the picture says "Pattern", "Poincaré disc" or "plane" any more: his note of Wed 2 Dec 2026)');
  await snap(page, 'e0');
  await page.evaluate(() => { window.orbiflow.choose({ f: 0 }); window.orbiflow.choose({ f: 2 }); }); await waitFrames(page, 2);
  ok(await page.evaluate(() => { const l = window.orbiflow.stage.deco.loop; return !!(l && !l.cap && l.total > 3); }), 'two opposite corners: the arc between them is drawn over the front, and no loop yet (they have to lean first)');
  const opp0 = await spikeDirs(page);
  await page.evaluate(() => window.orbiflow.cut()); await page.waitForTimeout(330);
  const oppLean = turned(opp0, await spikeDirs(page));
  await rest(page);
  st = await state(page);
  ok(st.cuts.length === 1 && Math.abs(st.cuts[0].len - 2 * Math.SQRT2) < 1e-6, 'its cut round opposite corners is 2.83 long');
  {
    const t = turned(opp0, await spikeDirs(page));
    ok(oppLean > 3 && oppLean < 30 && t < 70, 'the four corners lean a little, and none whirls round', `(${oppLean.toFixed(1)} degrees while they lean, ${t.toFixed(1)} at most in all)`);
    ok((await named(page)) === 'P2 Q2 R2 S2' && (await page.locator('.fig-label.is-cut').count()) === 1, 'the far piece comes off to the side: all four corners and the cut are in sight', `(${await named(page)})`);
  }
  await snap(page, 'e1');
  ok((await diff(page, 'e0', 'e1')) < 0.002, 'and has not moved the pattern');
  // ---- typing a surface
  await page.fill('#custom-in', '2346'); await page.waitForFunction(() => window.orbiflow.state().sig === '2346'); await waitFrames(page, 2);
  ok((await state(page)).sig === '2346', 'typing 2346 opens it');
  await page.fill('#custom-in', '22233'); await page.waitForFunction(() => window.orbiflow.state().sig === '22233'); await waitFrames(page, 2);
  ok((await state(page)).sig === '22233', 'typing 22233 opens it');
  await page.fill('#custom-in', '236'); await page.waitForFunction(() => window.orbiflow.state().sig === '632'); await waitFrames(page, 2);
  ok((await state(page)).sig === '632' && (await state(page)).kind === 'E' && (await page.evaluate(() => document.getElementById('custom-pop').hidden)), 'typing 236 opens the hexagonal wallpaper 632 (Euclidean)');
  await page.fill('#custom-in', '3*3'); await page.waitForFunction(() => window.orbiflow.state().sig === '3*3'); await waitFrames(page, 2);
  ok((await state(page)).sig === '3*3' && (await state(page)).kind === 'E' && (await page.evaluate(() => document.getElementById('custom-pop').hidden)), 'typing 3*3 opens the Euclidean wallpaper 3*3');
  await page.fill('#custom-in', '3*4'); await page.waitForFunction(() => window.orbiflow.state().sig === '3*4'); await waitFrames(page, 2);
  ok((await state(page)).sig === '3*4' && (await state(page)).kind === 'H' && (await page.evaluate(() => document.getElementById('custom-pop').hidden)), 'typing 3*4 opens the hyperbolic cone-plus-crown orbifold');
  await page.fill('#custom-in', '23*f'); await page.waitForFunction(() => !document.getElementById('custom-pop').hidden); await waitFrames(page, 1);
  ok((await state(page)).sig === '3*4' && !(await page.evaluate(() => document.getElementById('custom-pop').hidden)), 'typing invalid 23*f is refused with a reason, and nothing changes');
  // (three features are one pair of pants: nothing is eligible for a cut, so every chip is gray from the start)
  await page.fill('#custom-in', '33*23'); await page.waitForFunction(() => window.orbiflow.state().sig === '33*23'); await waitFrames(page, 2);
  ok(await page.evaluate(() => { const c = [...document.querySelectorAll('.feat')]; return window.orbiflow.state().sig === '33*23' && c.length === 3 && c.every((b) => b.dataset.inside === '1'); }) && /nothing to cut/.test(await page.textContent('#sub3')), 'on 33*23, three features and nothing to cut, every chip is gray from the start');
  // ---- crowns ("mirror with corner points is a crown")
  await page.fill('#custom-in', '333*4'); await page.waitForFunction(() => window.orbiflow.state().sig === '333*4'); await waitFrames(page, 2);
  st = await state(page);
  ok(st.sig === '333*4' && st.feats.join() === 'f0,f1,f2,c1' && st.pieces.length === 1 && st.cuts.length === 1 && st.cuts[0].crown === 0 && st.cuts[0].corners.join() === '4', 'typing 333*4 opens it: three cone points and a crown, which hangs by its neck and is a feature');
  ok((await page.locator('.feat').allTextContents()).join(' ') === 'P3 Q3 R3 ∗4' && (await page.locator('.card input[type=range]').count()) === 2 && (await page.locator('.card .join').count()) === 0, 'the crown has a chip, and its neck a card with a Length and a Twist and no Join');
  ok(await page.evaluate(() => { const sc = window.orbiflow.scene(), e = window.orbiflow.stage.pose.pieces[0].ends.find((q) => q.kind === 'crown'); return sc.segs.length >= 1 && !!e && e.corners.join() === '4'; }), 'its mirror is in the pattern, stretch by stretch, and it is a pointed cup on the surface');
  for (let i = 0; i < 3; i++) { await snap(page, 'warm'); await waitFrames(page, 2); }
  await snap(page, 'k0');
  await page.click('.feat[data-key="c1"]'); await page.click('.feat[data-key="f2"]');
  st = await state(page);
  ok(st.sel.join() === 'c1,f2' && st.canCut, 'a crown and a cone point can be cut off together');
  await page.click('#cut'); await settled(page);
  st = await state(page);
  ok(st.cuts.length === 2 && st.pieces.length === 2 && st.cuts[1].sides.map((x) => x.join()).sort().join('|') === 'f0,f1|f2,c1', 'the cut parts R and the crown from P and Q');
  await page.evaluate(() => window.orbiflow.choose(null)); await waitFrames(page, 2);
  await snap(page, 'k1');
  ok((await diff(page, 'k0', 'k1')) < 0.002, 'and has not moved the pattern', `(${((await diff(page, 'k0', 'k1')) * 100).toFixed(3)} %)`);
  await setRange(page, 1, 0.25); await waitFrames(page, 2);
  ok(Math.abs((await state(page)).cuts[0].tw - 0.25) < 1e-9 && await page.evaluate(() => Math.abs(window.orbiflow.stage.pose.pieces.flatMap((p) => p.ends).find((q) => q.kind === 'crown').roll + Math.PI / 2) < 1e-9), 'the neck\'s Twist turns the crown about its neck, a quarter turn for a quarter');
  await ctx.close();
}, 14);

import { errors, ok, aboutRest, state, rest, snap, diff } from '../harness.mjs';

export const runFamousInteractiveReps = async (A, reps, part) => {
  const repBad = [], errRep0 = errors.length;
  const c2BoxA = await A.locator('#c2').boundingBox();
  const cxA = c2BoxA.x + c2BoxA.width / 2, cyA = c2BoxA.y + c2BoxA.height / 2;
  for (const r of reps) {
    await A.evaluate((h) => { location.hash = h; }, r.slider ? `k=${r.k}&dec=1` : `k=${r.k}`);
    await A.waitForFunction((w) => window.orbiflow && window.orbiflow.state && window.orbiflow.state().sig === w, r.wantSig, { timeout: 10000 });
    await rest(A);
    const s0 = await state(A);
    if (s0.sig !== r.wantSig || s0.kind !== r.wantKind) { repBad.push(`${r.k}:got=${s0.sig}/${s0.kind}`); continue; }
    const chartHidden = await A.evaluate(() => document.getElementById('views-key').disabled);
    if ((r.wantKind !== 'B') === chartHidden) repBad.push(`${r.k}:chartHidden=${chartHidden}`);
    if (r.slider) {
      const nRanges = await A.locator('.card input[type=range]').count();
      if (nRanges < 1) repBad.push(`${r.k}:no-slider`);
      else {
        await snap(A, 'rep_s0');
        const moved = await A.evaluate(() => {
          const el = document.querySelector('.card input[type=range]');
          const cur = Number(el.value), lo = Number(el.min), hi = Number(el.max);
          const next = Math.abs(cur - lo) > Math.abs(hi - cur) ? lo + (hi - lo) * 0.2 : lo + (hi - lo) * 0.8;
          el.value = String(next);
          el.dispatchEvent(new Event('input', { bubbles: true }));
          el.dispatchEvent(new Event('change', { bubbles: true }));
          return Math.abs(next - cur);
        });
        await rest(A);
        await snap(A, 'rep_s1');
        const dp = await diff(A, 'rep_s0', 'rep_s1');
        if (!(moved > 0 && dp > 0.002)) repBad.push(`${r.k}:slider-no-change(dp=${dp.toFixed(4)})`);
      }
    }
    if (r.drag) {
      await snap(A, 'rep_d0');
      await A.mouse.move(cxA - 40, cyA - 20);
      await A.mouse.down();
      for (let i = 1; i <= 8; i++) {
        await A.mouse.move(cxA - 40 + i * 12, cyA - 20 + i * 6);
        await A.waitForTimeout(14);
      }
      await A.mouse.up();
      await rest(A);
      await snap(A, 'rep_d1');
      const dp = await diff(A, 'rep_d0', 'rep_d1');
      if (!(dp > 0.002)) repBad.push(`${r.k}:drag-no-change(dp=${dp.toFixed(4)})`);
    }
    if (r.wantKind === 'B') {
      // (the keys of the sound surfaces near a bad one are in its (i) card, and nowhere under the field: his note of
      //  Sun 13 Dec 2026, 08:45, "I don't need that completion. Keep it minimal")
      await A.click('#info-btn'); await A.waitForFunction(() => window.orbiflow.state().info === true, null, { timeout: 8000 }).catch(() => null); await aboutRest(A);
      const nTry = await A.locator('#about .ab-tries .try-btn').count();
      if (nTry < 1) repBad.push('23:no-try-btn');
      else {
        await A.locator('#about .ab-tries .try-btn').first().click();
        await rest(A);
        const afterTry = await state(A);
        if (afterTry.kind === 'B') repBad.push(`23:try-btn-stayed-bad(${afterTry.sig})`);
      }
      if ((await state(A)).info) { await A.click('#about-close'); await A.waitForFunction(() => window.orbiflow.state().info !== true, null, { timeout: 8000 }).catch(() => null); await aboutRest(A); }
    }
  }
  ok(repBad.length === 0 && errors.length === errRep0, `the 103 famous ones live (interactive ${part}): sliders, drag/pan, the views' key ready or not, and bad-orbifold try-buttons work across ${reps.length} representatives`, repBad.join('; '));
};

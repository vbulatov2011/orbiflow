import { section, errors, ok, open, state, rest, inked } from '../harness.mjs';
import { FAMOUS_LIVE_REPS } from '../helpers/famous-live-reps.mjs';
import { runFamousInteractiveReps } from '../helpers/run-famous-interactive-reps.mjs';

section('the 146 famous ones live: interactive reps 2/2 & Fluid', async () => {
  const { ctx: ac, page: A } = await open({ viewport: { width: 1280, height: 860 } }, '', true, false);
  await runFamousInteractiveReps(A, FAMOUS_LIVE_REPS.filter((_, i) => i % 2 === 1), '2/2');

  const fbLiveBad = [], errLive0 = errors.length;
  for (const [tok, wantSig] of [['*532', '*532'], ['o', 'o']]) {
    await A.evaluate((h) => { location.hash = h; }, `k=${tok}&print=fluid`);
    await A.waitForFunction((w) => window.orbiflow && window.orbiflow.state && window.orbiflow.state().sig === w && window.orbiflow.state().print === 'fluid' && window.orbiflow.fluid && window.orbiflow.fluid().ready && window.orbiflow.fluid().active, wantSig, { timeout: 10000 });
    await rest(A);
    const s = await state(A);
    const ink = await inked(A, 'c2');
    const barHid = await A.evaluate(() => document.getElementById('draw-btn').hidden);
    if (!s.fluidActive || barHid || ink <= 4) fbLiveBad.push(`${tok}:active=${s.fluidActive},barHid=${barHid},ink=${ink}`);
  }
  ok(fbLiveBad.length === 0 && errors.length === errLive0, 'Fluid print activates cleanly with zero errors on Sphere (*532) and extended Euclidean (o)', fbLiveBad.join('; '));

  const fbBad = [], errFb0 = errors.length;
  // (a bad orbifold's bare address has its Surface in front since Fri 4 Dec 2026: this is of its Pattern, so the tab is named)
  await A.evaluate(() => { location.hash = 'k=23&print=fluid&tab=pattern'; });
  await A.waitForFunction(() => window.orbiflow && window.orbiflow.state && window.orbiflow.state().sig === '23', null, { timeout: 10000 });
  await A.waitForTimeout(300);
  await rest(A);
  {
    const s = await state(A);
    const ink = await inked(A, 'c2');
    const barHid = await A.evaluate(() => document.getElementById('draw-btn').hidden);
    if (s.fluidActive || !barHid || ink <= 4) fbBad.push(`23:active=${s.fluidActive},barHid=${barHid},ink=${ink}`);
  }
  ok(fbBad.length === 0 && errors.length === errFb0, 'Fluid print falls back gracefully with zero errors on Bad (23)', fbBad.join('; '));
  await ac.close();
}, 24);

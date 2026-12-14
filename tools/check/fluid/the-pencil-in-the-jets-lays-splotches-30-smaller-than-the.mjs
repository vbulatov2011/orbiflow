import { section, ok, waitFrames, open, inkTo, rest } from '../harness.mjs';

// ---- the pencil in the Jets (his note of Sun 6 Dec 2026, 07:08)
section('his note of Sun 6 Dec 2026, 07:08: the pencil in the Jets lays splotches 30% smaller than the Fluid print\'s brush', async () => {
  const out = [];
  for (const sig of ['4*2', '2222', '237']) {
    const { ctx, page: J } = await open({ viewport: { width: 1100, height: 800 } }, 'k=' + encodeURIComponent(sig) + '&print=jets', true, true);
    await rest(J);
    const box = await J.evaluate(() => { const r = document.getElementById('c2').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
    const stroke = async () => {
      await inkTo(J, 'draw'); await waitFrames(J, 2);
      const before = await J.evaluate(() => window.orbiflow.painted());
      await J.mouse.move(box[0] - 60, box[1] - 40); await J.mouse.down();
      for (let i = 1; i <= 8; i++) { await J.mouse.move(box[0] - 60 + i * 15, box[1] - 40 + i * 10); await J.waitForTimeout(16); }
      await J.mouse.up(); await waitFrames(J, 3);
      const after = await J.evaluate(() => window.orbiflow.painted());
      return { laid: after.splats - before.splats, r: after.radius };
    };
    const jets = await stroke();
    await J.evaluate(() => window.orbiflow.setPrint('fluid')); await J.waitForFunction(() => window.orbiflow.state().print === 'fluid'); await rest(J);
    const fluid = await stroke();
    out.push({ sig, jets, fluid, k: jets.r / fluid.r });
    await ctx.close();
  }
  ok(out.every((o) => o.jets.laid > 0 && o.fluid.laid > 0 && o.jets.r > 0 && Math.abs(o.k - 0.7) < 0.012), 'the same stroke of the pencil, in the Jets and then in the Fluid print: the Jets\' splotch is 0.7 of the other\'s across ("make them, uh, thirty percent smaller"), on 4∗2 where he saw it, on a wallpaper with sliders and on a hyperbolic surface', `(${out.map((o) => `${o.sig}: ${o.jets.r.toFixed(4)} of ${o.fluid.r.toFixed(4)}, ${o.k.toFixed(3)}`).join('; ')})`);
}, 8);

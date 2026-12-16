import { section, ok } from '../harness.mjs';
import { stepped } from '../helpers/stepped.mjs';

// A pinch off centre also moves the pattern under the fingers. The radial
// component alone should cover the visible part of the disc in the step.
section('Disc pinch includes radius changes on Jets', async () => {
  for (const [chart, sig, anchor] of [['disc', '*642', 0], ['klein', '3333', 0.11]]) {
    const { page, ctx } = await stepped('k=' + sig + '&chart=' + chart + '&print=jets&z=1.29', 'laptop');
    try {
      const r = await page.evaluate(async offset => {
        const f = window.orbiflow, S = window.__step;
        const c = document.getElementById('c2'), b = c.getBoundingClientRect();
        await S.frames(45);
        f.fidelity.reset();
        let up = 0, down = 0, followed = 0;
        for (const dir of [-1, 1]) {
          for (let i = 0; i < 15; i++) {
            const prev = f.state().zoom;
            await S.frame(() => c.dispatchEvent(new WheelEvent('wheel', { bubbles: true, cancelable: true,
              ctrlKey: true, deltaY: dir * 24, deltaMode: 0, clientX: b.left + b.width * (0.5 + offset), clientY: b.top + b.height / 2 })));
            const z = f.state().zoom, delta = Math.log(z / prev);
            if (Math.abs(delta) < 0.005) continue;
            if (delta > 0) up++; else down++;
            const taps = f.fluid().flowTaps;
            const radius = Math.min(0.40 * Math.min(b.width, b.height) * z, Math.hypot(b.width, b.height) / 2);
            if (taps?.tentTravel >= radius * Math.abs(delta) * 0.95) followed++;
          }
        }
        const g = f.fidelity.get().ghost;
        return { up, down, followed, ghosts: g.ghostFrames, measured: g.movingFrames, coverage: g.shutterCoveredPct };
      }, anchor);
      ok(r.up >= 4 && r.down >= 4 && r.followed >= r.up + r.down - 1 && r.ghosts < (r.up + r.down) / 2 && r.coverage > 90,
        sig + ' ' + chart + ' follows inward and outward wheel zoom', JSON.stringify(r));
    } finally { await ctx.close(); }
  }
});

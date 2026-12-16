import { section, errors, ok, openBare, settled } from '../harness.mjs';
import { pick, contextOf } from '../../lib/devices.mjs';

// His note of Sun 13 Dec 2026, 12:55 (n-1213-125555):
// "33∞∞ Chain drops when zooming in to the limit at infinity"
// Quote: "I looked at 3-3, infinity-infinity, and, it's actually kinda smooth. The only jerk is when I hit the limits,
// when I, like, try to zoom in onto the infinity, and it kind of drops there. Other than that, it's really smooth scrolling."
section('his note of Sun 13 Dec 2026, 12:55 (n-1213-125555): cusped and compact Chains stay culled and smooth when zooming in to the limit across disc, uhp, and klein', async () => {
  const err0 = errors.length;
  const phone = contextOf(pick('pixel-10')[0], { colorScheme: 'dark' });

  const zoomAndMeasure = async (page, hash, steps = 20) => {
    await page.evaluate((h) => { location.hash = h; }, hash);
    await page.waitForFunction(() => Boolean(window.orbiflow && window.orbiflow.disc && window.orbiflow.state().print === 'chain'));
    await settled(page);

    return page.evaluate(async (nSteps) => {
      const o = window.orbiflow, d = o.disc;
      const cgl = d.getChainGL?.(), gl = cgl?.getGL?.();
      let maxDrawMs = 0, instCount = 0;
      const origDraw = d.draw;
      d.draw = function (opts) {
        const t0 = performance.now();
        const r = origDraw.call(this, opts);
        const dt = performance.now() - t0;
        if (dt > maxDrawMs) maxDrawMs = dt;
        return r;
      };

      const cv = document.getElementById('c2'), rect = cv.getBoundingClientRect();
      const px = rect.left + rect.width * 0.5, py = rect.top + rect.height * 0.5;
      for (let i = 0; i < nSteps; i++) {
        const ev = new WheelEvent('wheel', {
          bubbles: true, cancelable: true, clientX: px, clientY: py,
          deltaX: 0, deltaY: -180, deltaMode: 0, ctrlKey: true,
        });
        Object.defineProperty(ev, 'wheelDeltaY', { value: 120 });
        cv.dispatchEvent(ev);
        await new Promise((r) => requestAnimationFrame(r));
      }
      await new Promise((r) => setTimeout(r, 80));

      if (gl && d.renderPath() === 'chain-gl') {
        const origDAI = gl.drawArraysInstanced.bind(gl);
        gl.drawArraysInstanced = (mode, first, count, n) => {
          instCount += n;
          return origDAI(mode, first, count, n);
        };
        d.redrawGL();
        gl.drawArraysInstanced = origDAI;
      }
      d.draw = origDraw;
      return {
        zoom: +o.state().zoom.toFixed(3),
        rp: d.renderPath(),
        blurActive: !!d.blurInfo()?.blurActive,
        maxDrawMs: +maxDrawMs.toFixed(2),
        instCount,
      };
    }, steps);
  };

  const { ctx, page } = await openBare(phone, 'k=33ii&p=01a.a23&c=3.07016_0_0&print=chain&marks=0&v=1_0.0216456618_0.7919127208_0.7880327864&eye=2.966_0.151_1_2.031');
  try {
    const cases = [
      ['33ii disc (start z=24 -> 32)', 'k=33ii&p=01a.a23&c=3.07016_0_0&print=chain&marks=0&v=1_0.0216456618_0.7919127208_0.7880327864&eye=2.966_0.151_1_2.031&z=24'],
      ['33ii klein (start z=24 -> 32)', 'k=33ii&p=01a.a23&c=3.07016_0_0&print=chain&chart=klein&marks=0&v=1_0.0216456618_0.7919127208_0.7880327864&z=24'],
      ['33ii uhp (start z=24 -> 32)', 'k=33ii&p=01a.a23&c=3.07016_0_0&print=chain&chart=uhp&marks=0&v=1_0.0216456618_0.7919127208_0.7880327864&z=24'],
      ['23i disc (z=24 -> 32)', 'k=23i&print=chain&marks=0&z=24'],
      ['iii disc (z=24 -> 32)', 'k=iii&print=chain&marks=0&z=24'],
      ['222i disc (z=24 -> 32)', 'k=222i&print=chain&marks=0&z=24'],
      ['*23i disc (z=24 -> 32)', 'k=*23i&print=chain&marks=0&z=24'],
      ['3333 disc (z=24 -> 32)', 'k=3333&print=chain&marks=0&z=24'],
    ];
    const bad = [], notes = [];
    for (const [label, hash] of cases) {
      const r = await zoomAndMeasure(page, hash, 16);
      notes.push(`${label}: z=${r.zoom} rp=${r.rp} inst=${r.instCount} max=${r.maxDrawMs}ms`);
      if (r.zoom !== 32) bad.push(`${label}: zoom=${r.zoom} != 32`);
      if (r.blurActive) bad.push(`${label}: blurActive stuck true at limit`);
      if (r.maxDrawMs > 25) bad.push(`${label}: maxDrawMs=${r.maxDrawMs}ms > 25ms`);
      if (r.rp === 'chain-gl' && r.instCount > 120) bad.push(`${label}: unculled instances=${r.instCount} > 120 at z=32`);
    }
    ok(bad.length === 0, 'all cusped and compact Chains zoom cleanly to z=32 limit with culled instances, settled blur, and low CPU draw cost',
      bad.length ? bad.join('; ') : notes.join(' | '));
    ok(errors.length === err0, 'no page or console errors during high-zoom Chain sweep', errors.slice(err0, err0 + 3).join(' | '));
  } finally {
    await ctx.close();
  }
}, 20);

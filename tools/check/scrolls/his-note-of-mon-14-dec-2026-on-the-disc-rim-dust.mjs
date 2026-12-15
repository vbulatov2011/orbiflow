import { section, errors, ok } from '../harness.mjs';
import { stepped } from '../helpers/stepped.mjs';

section('his note of Mon 14 Dec 2026, 15:03, on *642 Clocks disc rim dust (n-1214-150326): closed hyperbolic discs merge rim dust into a smooth circle at rest and in motion without a moving dark strip', async () => {
  const err0 = errors.length;

  // Measure radial rim ink coverage right inside the 1.2-px rim outline (dCss = 1.0..3.0 px) along 180 rays
  // in sRGB 0..255 units (matching src/disc-rim-gap.js CONTRAST = 14; __ink.grab returns linear-light floats).
  const measureRim = () => {
    const G = window.orbiflow.disc.hypGeom();
    const g = window.__ink.grab(1);
    const { w, h, o } = g;
    const dpr = w / Math.max(1, window.orbiflow.disc.rect().width);
    const cx = G.cx * dpr, cy = G.cy * dpr, R = G.Rpx * dpr;
    const srgb = (v) => 255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(Math.max(0, v), 1 / 2.4) - 0.055);
    // Sample stage ground well outside the disc (bottom-left quadrant, clear of UI controls)
    const bgs = [];
    for (let k = 0; k < 24; k++) {
      const th = Math.PI * 0.6 + (Math.PI * 0.8 * k) / 24;
      const x = Math.round(cx + (R + 14 * dpr) * Math.cos(th));
      const y = Math.round(cy + (R + 14 * dpr) * Math.sin(th));
      if (x >= 0 && x < w && y >= 0 && y < h) {
        const j = 3 * (y * w + x);
        bgs.push([srgb(o[j]), srgb(o[j + 1]), srgb(o[j + 2])]);
      }
    }
    bgs.sort((a, b) => a[0] - b[0]);
    const bg = bgs[bgs.length >> 1] || [19, 19, 23];
    const contrastAt = (x, y) => {
      const xi = Math.round(x), yi = Math.round(y);
      if (xi < 0 || xi >= w || yi < 0 || yi >= h) return 0;
      const j = 3 * (yi * w + xi);
      return Math.max(Math.abs(srgb(o[j]) - bg[0]), Math.abs(srgb(o[j + 1]) - bg[1]), Math.abs(srgb(o[j + 2]) - bg[2]));
    };
    const ringAt = (dCss) => {
      const rad = R - dCss * dpr;
      let lit = 0, sum = 0;
      for (let k = 0; k < 180; k++) {
        const th = (2 * Math.PI * k) / 180;
        const c = contrastAt(cx + rad * Math.cos(th), cy + rad * Math.sin(th));
        if (c >= 14) lit++;
        sum += c;
      }
      return { cov: lit / 180, mean: +(sum / 180).toFixed(1) };
    };
    return { dark: !!window.orbiflow.state().dark, bg: bg.map(Math.round), d10: ringAt(1.0), d15: ringAt(1.5), d20: ringAt(2.0), d25: ringAt(2.5), d30: ringAt(3.0) };
  };

  // -- 1) Sweep closed hyperbolic orbifolds at rest (Clocks full & empty, Scrolls, dark & light, marks on & off, disc & klein)
  {
    const darkViews = [
      ['*642 clocks disc dark full', 'k=*642&p=k0-k1-k2&c=&print=clocks&v=0_-1.6257470437_0.4013664723_2.8979935651&eye=0.048_0.164_1_0.052', 3.0, false],
      ['*642 clocks disc dark empty', 'k=*642&p=k0-k1-k2&c=&print=clocks&v=0_-1.6257470437_0.4013664723_2.8979935651&eye=0.048_0.164_1_0.052', 0.0, false],
      ['*642 clocks disc nomarks dark', 'k=*642&p=k0-k1-k2&c=&print=clocks&marks=0&v=0_-1.6257470437_0.4013664723_2.8979935651', 3.0, false],
      ['*642 scrolls disc dark', 'k=*642&p=k0-k1-k2&c=&print=scrolls&v=0_-1.6257470437_0.4013664723_2.8979935651', null, false],
      ['*732 clocks disc dark', 'k=*732&print=clocks', 3.0, false],
      ['*642 clocks klein dark', 'k=*642&print=clocks&chart=klein', 3.0, true],
      ['*732 clocks klein dark', 'k=*732&print=clocks&chart=klein', 3.0, true],
    ];
    const lightViews = [
      ['*642 clocks disc light full', 'k=*642&p=k0-k1-k2&c=&print=clocks&v=0_-1.6257470437_0.4013664723_2.8979935651&theme=light', 3.0, false],
      ['*642 clocks disc light empty', 'k=*642&p=k0-k1-k2&c=&print=clocks&v=0_-1.6257470437_0.4013664723_2.8979935651&theme=light', 0.0, false],
      ['*642 scrolls disc light', 'k=*642&p=k0-k1-k2&c=&print=scrolls&v=0_-1.6257470437_0.4013664723_2.8979935651&theme=light', null, false],
      ['*732 clocks disc light', 'k=*732&print=clocks&theme=light', 3.0, false],
    ];
    const bad = [];
    let cuspTop = null;
    for (const [wantDark, initHash, views] of [
      [true, darkViews[0][1], darkViews],
      [false, lightViews[0][1], lightViews],
    ]) {
      const { ctx, page } = await stepped(initHash, 'ipad-chrome');
      for (const [label, hash, seekT, isKlein] of views) {
        const r = await page.evaluate(async ({ h, t, fnSrc }) => {
          const f = window.orbiflow, S = window.__step;
          location.hash = h;
          await S.breathe();
          await S.frames(8);
          if (t !== null) { f.clocks(t); await S.frames(4); }
          const measure = eval('(' + fnSrc + ')');
          return measure();
        }, { h: hash, t: seekT, fnSrc: measureRim.toString() });
        const pass = r.dark === wantDark && (isKlein ? r.d10.cov >= 0.98 : (r.d15.cov >= 0.98 && r.d20.cov >= 0.98));
        if (!pass) {
          bad.push(`${label} (dark=${r.dark}): d1.0=${(100 * r.d10.cov).toFixed(0)}%(c=${r.d10.mean}) d1.5=${(100 * r.d15.cov).toFixed(0)}%(c=${r.d15.mean}) d2.0=${(100 * r.d20.cov).toFixed(0)}%(c=${r.d20.mean})`);
        }
      }
      if (wantDark) {
        // Negative control: cusped 23∞ must keep its open horodisc cusp bare at the top of the disc (no merged ring over cusps),
        // and open-funnel *|*|* must keep its open rim arcs bare.
        cuspTop = await page.evaluate(async () => {
          const f = window.orbiflow, S = window.__step;
          const srgb = (v) => 255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(Math.max(0, v), 1 / 2.4) - 0.055);
          const countBare = (degList) => {
            const G = f.disc.hypGeom(), g = window.__ink.grab(1), { w, h, o } = g;
            const dpr = w / Math.max(1, f.disc.rect().width);
            const cx = G.cx * dpr, cy = G.cy * dpr, R = G.Rpx * dpr;
            const bgJ = 3 * (Math.round(cy + (R + 14 * dpr)) * w + Math.round(cx));
            const bg = [srgb(o[bgJ] || 0), srgb(o[bgJ + 1] || 0), srgb(o[bgJ + 2] || 0)];
            let bare = 0;
            for (const deg of degList) {
              const th = (deg * Math.PI) / 180;
              const x = Math.round(cx + (R - 2.5 * dpr) * Math.cos(th)), y = Math.round(cy + (R - 2.5 * dpr) * Math.sin(th));
              const j = 3 * (y * w + x);
              const c = Math.max(Math.abs(srgb(o[j]) - bg[0]), Math.abs(srgb(o[j + 1]) - bg[1]), Math.abs(srgb(o[j + 2]) - bg[2]));
              if (c < 14) bare++;
            }
            return { bare, total: degList.length };
          };
          location.hash = 'k=23%E2%88%9E&print=clocks&marks=0';
          await S.breathe(); await S.frames(8); f.clocks(3.0); await S.frames(4);
          const cusp = countBare([-96, -95, -94, -93, -92, -91, -90, -89, -88, -87, -86, -85, -84]);
          location.hash = 'k=*%7C*%7C*&print=clocks&marks=0';
          await S.breathe(); await S.frames(8); f.clocks(3.0); await S.frames(4);
          const funnel = countBare(Array.from({ length: 72 }, (_, i) => i * 5));
          return { cusp, funnel };
        });
      }
      await ctx.close();
    }
    const nRest = darkViews.length + lightViews.length;
    ok(bad.length === 0, 'closed hyperbolic Clocks and Scrolls merge rim dust into a smooth circle across surfaces, themes, phases and disc/klein', bad.length ? bad.join('; ') : `(${nRest} views all >= 98% rim coverage)`);
    ok(cuspTop.cusp.bare >= 10 && cuspTop.funnel.bare >= 20, 'cusped (23∞) and open-funnel (*|*|*) hyperbolic surfaces stay clear of a merged rim ring', `cuspBare=${cuspTop.cusp.bare}/${cuspTop.cusp.total} funnelBare=${cuspTop.funnel.bare}/${cuspTop.funnel.total}`);
  }

  // -- 2) Moving drag on *642 Clocks (dark & light) and Scrolls (light): WebGL mesh keeps full rim coverage (no dark strip, 0 disc-rim-gap anomalies)
  for (const [label, hash, seekT] of [
    ['*642 clocks dark', 'k=*642&p=k0-k1-k2&c=&print=clocks&v=0_-1.6257470437_0.4013664723_2.8979935651&eye=0.048_0.164_1_0.052', 3.0],
    ['*642 clocks light', 'k=*642&p=k0-k1-k2&c=&print=clocks&v=0_-1.6257470437_0.4013664723_2.8979935651&eye=0.048_0.164_1_0.052&theme=light', 3.0],
    ['*642 clocks light empty', 'k=*642&p=k0-k1-k2&c=&print=clocks&v=0_-1.6257470437_0.4013664723_2.8979935651&eye=0.048_0.164_1_0.052&theme=light', 0.0],
    ['*642 scrolls light', 'k=*642&p=k0-k1-k2&c=&print=scrolls&v=0_-0.9387009834_0.3268607534_-0.3980460749&theme=light', null],
  ]) {
    const { ctx, page } = await stepped(hash, 'ipad-chrome');
    const res = await page.evaluate(async ({ t, fnSrc }) => {
      const f = window.orbiflow, S = window.__step, cv = document.getElementById('c2'), r = cv.getBoundingClientRect();
      if (t !== null) { f.clocks(t); await S.frames(4); }
      // Let stationary rim reference settle
      await S.frames(20);
      const x0 = r.left + r.width * 0.42, y0 = r.top + r.height * 0.5;
      cv.dispatchEvent(new PointerEvent('pointerdown', { clientX: x0, clientY: y0, pointerId: 1, bubbles: true }));
      let meshSeen = false, minCov = 1, worst = null;
      const measure = eval('(' + fnSrc + ')');
      for (let i = 1; i <= 24; i++) {
        cv.dispatchEvent(new PointerEvent('pointermove', { clientX: x0 + i * 7, clientY: y0 + i * 4, pointerId: 1, bubbles: true }));
        await S.frames(1);
        const c = f.clocks();
        if (c.mesh) meshSeen = true;
        if (i === 18 || i === 22) {
          const m = measure();
          const cov = Math.min(m.d15.cov, m.d20.cov, m.d25.cov);
          if (cov < minCov) { minCov = cov; worst = m; }
        }
      }
      cv.dispatchEvent(new PointerEvent('pointerup', { clientX: x0 + 24 * 7, clientY: y0 + 24 * 4, pointerId: 1, bubbles: true }));
      await S.frames(15);
      const gaps = f.fidelity.get().anomalies.filter((a) => a.kind === 'disc-rim-gap').length;
      return { meshSeen, minCov, worst, gaps };
    }, { t: seekT, fnSrc: measureRim.toString() });
    await ctx.close();
    ok(res.meshSeen && res.minCov >= 0.98 && res.gaps === 0,
      `${label} moving drag keeps smooth rim all the way to the outline with no moving strip and 0 disc-rim-gap anomalies`,
      `mesh=${res.meshSeen} minCov=${(100 * res.minCov).toFixed(0)}% gaps=${res.gaps} worst=${JSON.stringify(res.worst)}`);
  }

  ok(errors.length === err0, 'no page or script errors during disc-rim-dust checks', errors.slice(err0).join('; '));
});

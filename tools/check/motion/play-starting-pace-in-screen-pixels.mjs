import { section, ok, open, rest } from '../harness.mjs';
import { pick, contextOf } from '../../lib/devices.mjs';

// His note of Mon 14 Dec 2026, 20:44 (n-1214-204449):
// "when I press play on 442 on my phone now, the play is very slow ... In the default view, when I press play,
// the number of pixels that get moved per second on the screen is roughly the same in all geometries and all
// OrbiFolds for the starting view".
section('his note of Mon 14 Dec 2026, 20:44 (n-1214-204449): Play starting pace moves at the same screen CSS pixels/sec across geometries, charts, prints, zooms, and devices', async () => {
  const pixel10 = contextOf(pick('pixel-10')[0], { colorScheme: 'dark' });
  const laptop = contextOf(pick('laptop')[0], { colorScheme: 'dark' });

  const readPace = (pg) => pg.evaluate(async () => {
    const fn = window.orbiflow;
    fn.goOn(true);
    const fr = () => new Promise((res) => requestAnimationFrame(() => res(0)));
    for (let i = 0; i < 6; i++) await fr();
    const p = fn.play();
    const st = fn.state();
    const pv = fn.disc && typeof fn.disc.paintView === 'function' ? fn.disc.paintView() : null;
    const box = document.getElementById('c2').getBoundingClientRect();
    let pxPerSec = NaN;
    if (p && pv) {
      if (st.kind === 'H') {
        const base = pv.geom ? pv.geom.originScale : pv.originScale;
        let flow = 1;
        if (st.chart !== 'uhp' && p.F) {
          // Hyperbolic speed at ORIGIN along geodesic frame F is cosh(d) = F[8].
          const c = Number.isFinite(p.F[8]) && p.F[8] > 1 ? p.F[8] : 1;
          flow = c;
        }
        pxPerSec = p.v * base * flow;
      } else if (st.kind === 'S') {
        pxPerSec = p.v * (st.chart === 'peirce' && pv.sphereGeom ? pv.sphereGeom.S : pv.originScale);
      } else if (st.kind === 'E') {
        const ge = pv.euclidGeom;
        if (st.chart === 'ring' && ge) pxPerSec = (p.v / ge.ringKappa) * ge.ringMid;
        else if (st.chart === 'riemann' && ge) pxPerSec = p.v * (p.spin ? 0.55 * ge.Rpx : ge.Rpx);
        else if (ge) pxPerSec = p.v * ge.originScale;
        else pxPerSec = p.v * (p.spin ? 0.5 * pv.Rpx : pv.scaleE);
      }
    }
    fn.goOn(false);
    return {
      sig: st.sig, kind: st.kind, chart: st.chart, print: st.print, zoom: st.zoom,
      v: p ? p.v : 0, pxPerSec, w: Math.round(box.width), h: Math.round(box.height),
    };
  });

  // 1. Pixel 10 Pro XL: 2222 reference + his exact 442 Scrolls case + *632 + 3333 + 532 + 22i + 5.
  {
    const { ctx, page: P } = await open(pixel10, 'k=2222&print=scrolls&marks=0', true, true);
    await rest(P);
    const ref = await readPace(P);
    ok(Math.abs(ref.pxPerSec - 100) < 1.5,
      'Pixel 10 reference 2222 plane Scrolls starts at 100 CSS px/s',
      `(${ref.pxPerSec.toFixed(1)} px/s, v=${ref.v.toFixed(3)}, canvas ${ref.w}x${ref.h})`);

    const cases = [
      ['442 Scrolls plane (his ep 17866)', 'k=442&print=scrolls&marks=0'],
      ['442 Jets plane', 'k=442&print=jets&marks=0'],
      ['*632 Scrolls plane', 'k=*632&print=scrolls&marks=0'],
      ['3333 Chain disc', 'k=3333&print=chain&marks=0'],
      ['3333 Chain klein', 'k=3333&chart=klein&print=chain&marks=0'],
      ['3333 Chain uhp', 'k=3333&chart=uhp&print=chain&marks=0'],
      ['532 Chain globe', 'k=532&print=chain&marks=0'],
      ['532 Chain stereo', 'k=532&chart=stereo&print=chain&marks=0'],
      ['532 Chain peirce', 'k=532&chart=peirce&print=chain&marks=0'],
      ['532 Jets peirce', 'k=532&chart=peirce&print=jets&marks=0'],
      ['22i Scrolls ring', 'k=22i&chart=ring&print=scrolls&marks=0'],
      ['5. Scrolls plane', 'k=5.&print=scrolls&marks=0'],
      ['5. Scrolls logpolar', 'k=5.&chart=logpolar&print=scrolls&marks=0'],
      ['442 Clocks riemann', 'k=442&chart=riemann&print=clocks&marks=0'],
    ];
    const bad = [];
    for (const [label, hash] of cases) {
      await P.evaluate((h) => { location.hash = h; }, hash);
      await rest(P);
      const r = await readPace(P);
      if (!(Math.abs(r.pxPerSec - ref.pxPerSec) < 2.0)) {
        bad.push(`${label}: ${r.pxPerSec.toFixed(1)} px/s (ref ${ref.pxPerSec.toFixed(1)})`);
      }
    }
    ok(bad.length === 0,
      'Pixel 10 sweep across 14 surfaces/charts/prints (including 442 Scrolls, *632, 3333, 532, 22∞, 5•, Riemann) matches 2222 CSS px/s',
      bad.length ? bad.join('; ') : `(all 14 within 2 px/s of ${ref.pxPerSec.toFixed(1)} px/s)`);
    await ctx.close();
  }

  // 2. Laptop: cross-device parity with Pixel 10 + off-center hyperbolic ooooooo + proj/projdisc/lambert + 2x zoom parity
  {
    const { ctx, page: L } = await open(laptop, 'k=2222&print=scrolls&marks=0', true, true);
    await rest(L);
    const ref = await readPace(L);
    ok(Math.abs(ref.pxPerSec - 100) < 1.5,
      'Laptop reference 2222 plane Scrolls matches Pixel 10 at 100 CSS px/s',
      `(${ref.pxPerSec.toFixed(1)} px/s, v=${ref.v.toFixed(3)}, canvas ${ref.w}x${ref.h})`);

    const cases = [
      ['ooooooo Chain disc (off-center geodesic)', 'k=ooooooo&print=chain&marks=0'],
      ['442 Scrolls proj', 'k=442&chart=proj&print=scrolls&marks=0'],
      ['442 Jets riemann', 'k=442&chart=riemann&print=jets&marks=0'],
      ['5. Scrolls riemann', 'k=5.&chart=riemann&print=scrolls&marks=0'],
      ['*532 Chain projdisc', 'k=*532&chart=projdisc&print=chain&marks=0'],
      ['532 Chain lambert', 'k=532&chart=lambert&print=chain&marks=0'],
      ['2222 Scrolls z=2', 'k=2222&print=scrolls&marks=0&z=2'],
      ['3333 Disc z=2', 'k=3333&print=chain&marks=0&z=2'],
    ];
    const bad = [];
    for (const [label, hash] of cases) {
      await L.evaluate((h) => { location.hash = h; }, hash);
      await rest(L);
      const r = await readPace(L);
      if (!(Math.abs(r.pxPerSec - ref.pxPerSec) < 2.0)) {
        bad.push(`${label}: ${r.pxPerSec.toFixed(1)} px/s (ref ${ref.pxPerSec.toFixed(1)})`);
      }
    }
    ok(bad.length === 0,
      'Laptop sweep (ooooooo disc, proj, riemann wallpaper/rosette, projdisc, lambert, and 2x zoom) holds exact 100 CSS px/s',
      bad.length ? bad.join('; ') : `(all 8 within 2 px/s of ${ref.pxPerSec.toFixed(1)} px/s)`);
    await ctx.close();
  }
}, 4);

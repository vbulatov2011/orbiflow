// Report initial translation in screen CSS pixels per second, using the live chart scale.
export const readPace = (pg) => pg.evaluate(async () => {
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

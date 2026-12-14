

/**
 * The light of the ball over its ground, in the page: `all`, the mean over the ball; `rings`, the means over rings round the
 * far point, up to 0.03, 0.06, 0.12, 0.25 and 0.45 of the ball's radius from it, null where the picture has under 60 points
 * of one or less than half of it. The scrolls there are small, so each ring holds many, and the same pattern is as strong in each.
 */
export const ballLight = (page, k = 0.5) => page.evaluate((k) => {
  const g = window.__ink.grab(k), p = window.orbiflow.paintView(), R = p.euclidGeom.riemannView, box = document.getElementById('stage2').getBoundingClientRect(), cv = document.getElementById('c2').getBoundingClientRect();
  const cx = k * (p.cx + cv.left - box.left), cy = k * (p.cy + cv.top - box.top), rad = k * p.Rpx, fx = cx - rad * R[2], fy = cy + rad * R[5], to = [0.03, 0.06, 0.12, 0.25, 0.45];
  const lin = (c) => ((c / 255 + 0.055) / 1.055) ** 2.4, bg = (getComputedStyle(document.body).backgroundColor.match(/\d+/g) || [19, 19, 23]).map(Number), ground = 0.2126 * lin(bg[0]) + 0.7152 * lin(bg[1]) + 0.0722 * lin(bg[2]);
  const n = to.map(() => 0), s = to.map(() => 0); let N = 0, T = 0;
  for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) {
    if ((x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 > (0.97 * rad) ** 2) continue;
    const j = 3 * (y * g.w + x), v = 0.2126 * g.o[j] + 0.7152 * g.o[j + 1] + 0.0722 * g.o[j + 2] - ground, d = Math.hypot(x + 0.5 - fx, y + 0.5 - fy) / rad; N++; T += v;
    if (R[8] < 0) for (let t = 0; t < to.length; t++) if (d < to[t]) { n[t]++; s[t] += v; break; }
  }
  return { zoom: window.orbiflow.state().zoom, all: N ? T / N : 0, rings: to.map((d, t) => (n[t] < Math.max(60, 0.5 * Math.PI * rad * rad * (d * d - (t ? to[t - 1] : 0) ** 2)) ? null : s[t] / n[t])), far: [fx / k, fy / k] };
}, k);

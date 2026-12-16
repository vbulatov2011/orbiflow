// chart.js — Poincaré disc, upper half-plane, and Beltrami-Klein disc projections and exact Borel motions.
// Pure ES module with no DOM dependencies.

import { mul, rot, ty, fromDisc, toDisc } from './hyp.js';
import { makeModel, sigOf, sigText } from './model.js';
import { scene } from './pattern.js';

export const CHARTS = ['disc', 'uhp', 'klein'];
export const CHART_NAMES = {
  disc: 'Poincaré disc',
  uhp: 'Upper half-plane',
  klein: 'Klein disc',
};

export const ZOOM_MIN = 0.35;
export const ZOOM_MAX = 8.0;
export const HYP_ZOOM_MAX = 32.0;
export const clampZoom = (z) => (Number.isFinite(z) && z > 0 ? Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, z)) : 1);
export const clampHypZoom = (z) => (Number.isFinite(z) && z > 0 ? Math.max(ZOOM_MIN, Math.min(HYP_ZOOM_MAX, z)) : 1);
/** UHP minimum zoom = 1 keeps the real-axis boundary at the viewport floor (avoids blank region below the rim). */
export const UHP_ZOOM_MIN = 1;
export const chartZoomMin = (chart) => (normChart(chart) === 'uhp' ? UHP_ZOOM_MIN : ZOOM_MIN);

/**
 * Next UHP chart zoom so an optical zoom anchored at screen height `y` dilates screen pixels uniformly by `factor`
 * around `(x, y)` while keeping `y0 = y0Base + SBase * (zoom - 1)`:
 *   y0(z2) - y = factor * (y0(z1) - y)  =>  z2 = 1 + (z1 - 1) * factor + (factor - 1) * (y0Base - y) / SBase.
 */
export function uhpAnchorZoom(G, zoom, factor, y) {
  if (!G || !(G.SBase > 0) || !Number.isFinite(zoom) || !Number.isFinite(factor) || !(factor > 0) || !Number.isFinite(y)) {
    return zoom * factor;
  }
  if (!(G.y0 - y > 1e-3)) return zoom * factor;
  return 1 + (zoom - 1) * factor + (factor - 1) * ((G.y0Base - y) / G.SBase);
}

const normChart = (chart) => (chart === 'uhp' || chart === 1 ? 'uhp' : chart === 'klein' || chart === 2 ? 'klein' : 'disc');

/**
 * Parse `chart=...` from URL search/hash text, defaulting to `'disc'`.
 */
export function chartOf(text) {
  const raw = String(text || '').trim();
  if (!raw) return 'disc';
  const parts = raw.includes('?') || raw.includes('#') ? raw.split(/[?#]/).slice(1) : [raw];
  for (let i = parts.length - 1; i >= 0; i--) {
    if (!parts[i]) continue;
    let q;
    try { q = new URLSearchParams(parts[i]); } catch { continue; }
    const v = (q.get('chart') || '').toLowerCase();
    if (v === 'uhp' || v === 'klein' || v === 'disc') return v;
  }
  return 'disc';
}

/**
 * Parabolic horizontal translation w -> w + beta in the upper half-plane (fixing (0, 1, 1)).
 */
export function uhpTranslate(beta) {
  const h = 0.5 * beta * beta;
  return [1, -beta, beta, beta, 1 - h, h, beta, -h, 1 + h];
}

/**
 * Exact Borel subgroup motion S = R_{-theta} T_beta ty(ln lambda) R_theta carrying fromUV to toUV
 * in the upper half-plane chart tilted by uhpAngle, plus its 1-parameter subgroup interpolation part(frac).
 */
export function uhpBorelMotion(uhpAngle, fromUV, toUV) {
  if (!fromUV || !toUV) return null;
  const u1 = fromUV[0], v1 = fromUV[1], u2 = toUV[0], v2 = toUV[1];
  if (!Number.isFinite(uhpAngle) || !Number.isFinite(u1) || !Number.isFinite(v1) || !Number.isFinite(u2) || !Number.isFinite(v2)) return null;
  if (!(v1 > 0) || !(v2 > 0)) return null;
  const lam = v2 / v1;
  const logLam = Math.log(lam);
  const beta = u2 - lam * u1;
  if (!Number.isFinite(logLam) || !Number.isFinite(beta)) return null;
  const R = rot(uhpAngle);
  const Ri = rot(-uhpAngle);
  const at = (ll, b) => mul(Ri, mul(mul(uhpTranslate(b), ty(ll)), R));
  const S = at(logLam, beta);
  const fullExp = Math.abs(logLam) < 1e-8 ? 0 : Math.exp(logLam) - 1;
  const part = (frac) => {
    const f = Number.isFinite(frac) ? frac : 0;
    const llf = logLam * f;
    const b = Math.abs(logLam) < 1e-8 ? beta * f : (beta * (Math.exp(llf) - 1)) / fullExp;
    return at(llf, b);
  };
  return { S, beta, logLam, part };
}

const uhpAngleCache = new Map();

/**
 * Default upper half-plane rotation angle for a model: places the nearest cusp (or ideal corner) at infinity
 * in its default state when one lies within X[2] < 12, or returns 0 otherwise.
 */
export function defaultUhpAngle(m) {
  if (!m || m.kind !== 'H') return 0;
  const hasInf = (m.st && m.st.orders && m.st.orders.includes(Infinity)) ||
    (m.st && m.st.corners && m.st.corners.includes(Infinity));
  if (!hasInf) return 0;
  const key = sigText(m);
  if (uhpAngleCache.has(key)) return uhpAngleCache.get(key);
  const sc0 = scene(makeModel(sigOf(m)), 3.5);
  const ideal = (sc0.ideal || []).concat(sc0.tips || []);
  let X0 = null;
  if (ideal.length) {
    let minZ = Infinity;
    for (let i = 0; i < ideal.length; i++) {
      if (ideal[i].X[2] < minZ) minZ = ideal[i].X[2];
    }
    const tol = 1e-6 * (1 + minZ);
    let bestDiff = Infinity;
    let bestAng = Infinity;
    for (let i = 0; i < ideal.length; i++) {
      const cand = ideal[i];
      if (cand.X[2] > minZ + tol) continue;
      const ang = Math.atan2(cand.X[1], cand.X[0]);
      const diff = Math.abs(ang - Math.PI / 2);
      if (diff < bestDiff - 1e-12 || (Math.abs(diff - bestDiff) <= 1e-12 && ang < bestAng)) {
        X0 = cand;
        bestDiff = diff;
        bestAng = ang;
      }
    }
  }
  const angle = X0 && X0.X[2] < 12 ? Math.PI / 2 - Math.atan2(X0.X[1], X0.X[0]) : 0;
  uhpAngleCache.set(key, angle);
  return angle;
}

/**
 * Screen geometry and projection parameters for a chart on a W x H CSS-pixel canvas.
 */
export function chartGeom(chart, W, H, uhpAngle = 0, zoom = 1, fitW = W, panX = 0, panY = 0) {
  const c = normChart(chart);
  const chartId = c === 'uhp' ? 1 : c === 'klein' ? 2 : 0;
  const fw = c !== 'uhp' && Number.isFinite(fitW) && fitW > 0 ? fitW : W;
  const cx = fw / 2 + (c !== 'uhp' && Number.isFinite(panX) ? panX : 0);
  const cy = H / 2 + (c !== 'uhp' && Number.isFinite(panY) ? panY : 0);
  const zm = clampHypZoom(zoom);
  const RpxBase = Math.max(10, (0.94 * Math.min(fw, H)) / 2);
  const Rpx = RpxBase * zm;
  // (the half-plane's rim is at the foot of the picture itself. His note of Fri 11 Dec 2026, 16:40, on 3333:
  // "right now there is a black strip at the bottom. I think the position can be changed so that I don't have
  // this strip". Until then the rim's line stood 10 to 14 px above the foot, and under it the plane has nothing.
  // The scale is as it was: what a unit takes is reckoned from where the rim stood, so nothing changes size.)
  const y0Base = H;
  const SBase = Math.max(10, 0.38 * Math.min(W, H - Math.max(10, Math.min(14, Math.round(H * 0.03))) - 8));
  const cyUhp = y0Base - SBase;
  const S = SBase * zm;
  const y0 = Math.max(y0Base, cyUhp + S);
  const cosA = Math.cos(uhpAngle);
  const sinA = Math.sin(uhpAngle);
  const originScale = c === 'uhp' ? S : c === 'klein' ? Rpx : Rpx / 2;
  return { chart: c, chartId, W, H, cx, cy, Rpx, RpxBase, y0, y0Base, S, SBase, uhpAngle, cosA, sinA, originScale, zoom: zm };
}

/**
 * chartGeom laid where a painter lays its picture: a centre (cx, cy) or a radius handed in stands in for the chart's own
 * (undefined keeps it). The turn is taken as given (undefined is 0); a chart or a zoom that is not one is the disc and 1,
 * as chartGeom reads them. The folding pass (domain-gl.js) and chain-gl.js lay their pictures by it: until Mon 14 Dec
 * 2026 each had a resolveChartGeom of its own, giving the same numbers to what each of them is handed.
 */
export function chartGeomAt(chart, W, H, uhpAngle, cx, cy, Rpx, zoom = 1) {
  const G = chartGeom(chart || 'disc', W, H, uhpAngle, zoom || 1);
  if (cx !== undefined) G.cx = cx;
  if (cy !== undefined) G.cy = cy;
  if (Rpx !== undefined) G.Rpx = Rpx;
  return G;
}

/**
 * Project a hyperboloid point p into an existing [sx, sy, k] array `out` (zero-allocation hot path).
 */
export function projectInto(G, p, out) {
  if (G.chartId === 1) {
    const rx = G.cosA * p[0] - G.sinA * p[1];
    const ry = G.sinA * p[0] + G.cosA * p[1];
    const k = G.S / Math.max(1e-9, p[2] - ry);
    out[0] = G.cx + k * rx;
    out[1] = G.y0 - k;
    out[2] = k;
    return out;
  }
  if (G.chartId === 2) {
    const z = Math.max(1, p[2]);
    const invZ = 1 / z;
    out[0] = G.cx + G.Rpx * p[0] * invZ;
    out[1] = G.cy - G.Rpx * p[1] * invZ;
    out[2] = (G.Rpx * invZ) / Math.sqrt(z);
    return out;
  }
  const k = G.Rpx / (1 + p[2]);
  out[0] = G.cx + k * p[0];
  out[1] = G.cy - k * p[1];
  out[2] = k;
  return out;
}

/**
 * Project a hyperboloid point p to [sx, sy, k] (CSS pixels, plus conformal/area screen scale k).
 */
export function project(G, p) {
  return projectInto(G, p, [0, 0, 0]);
}

/**
 * Maximum directional screen scale (px per hyperbolic unit) at hyperboloid point p.
 */
export function scaleMax(G, p) {
  if (G.chartId === 1) {
    return G.S / Math.max(1e-6, p[2] - (G.sinA * p[0] + G.cosA * p[1]));
  }
  if (G.chartId === 2) {
    return G.Rpx / Math.max(1, p[2]);
  }
  return G.Rpx / (1 + p[2]);
}

/**
 * Screen scale factor at hyperboloid point p (matches project(G, p)[2]).
 */
export function scaleAt(G, p) {
  return project(G, p)[2];
}

/**
 * Map hyperboloid point p to upper half-plane coordinates [u, v].
 */
export function toUhp(G, p) {
  const rx = G.cosA * p[0] - G.sinA * p[1];
  const ry = G.sinA * p[0] + G.cosA * p[1];
  const den = Math.max(1e-12, p[2] - ry);
  return [rx / den, 1 / den];
}

/**
 * Unproject CSS pixel coordinates (x, y) back to { z, p } (Poincaré disc z and hyperboloid p), or null outside chart.
 */
export function unproject(G, x, y) {
  if (G.chartId === 1) {
    const u = (x - G.cx) / G.S;
    const v = (G.y0 - y) / G.S;
    if (!(v > 0.004)) return null;
    const r2 = u * u + v * v;
    const rx = u / v;
    const ry = (r2 - 1) / (2 * v);
    const pz = (r2 + 1) / (2 * v);
    const p = [G.cosA * rx + G.sinA * ry, -G.sinA * rx + G.cosA * ry, pz];
    return { z: toDisc(p), p };
  }
  if (G.chartId === 2) {
    const kx = (x - G.cx) / G.Rpx;
    const ky = -(y - G.cy) / G.Rpx;
    const r2 = kx * kx + ky * ky;
    if (!(r2 < 0.9998)) return null;
    const pz = 1 / Math.sqrt(1 - r2);
    const p = [kx * pz, ky * pz, pz];
    return { z: toDisc(p), p };
  }
  const u = (x - G.cx) / G.Rpx;
  const v = -(y - G.cy) / G.Rpx;
  if (!(u * u + v * v < 0.9985)) return null;
  return { z: [u, v], p: fromDisc(u, v) };
}

/**
 * Unproject a pointer just on or within `padPx` outside a hyperbolic chart's horizon boundary
 * (for hovering/clicking cusp dots drawn on the rim) onto a slightly interior point, or null otherwise.
 */
export function unprojectNearRim(G, x, y, padPx = 8) {
  if (!G) return null;
  if (G.chartId === 1) {
    if (!(G.S > 0) || x < -padPx || x > G.W + padPx) return null;
    const u = (x - G.cx) / G.S;
    const v = (G.y0 - y) / G.S;
    if (v > 0.004 || v < -padPx / G.S) return null;
    const vc = 0.005;
    const r2 = u * u + vc * vc;
    const rx = u / vc;
    const ry = (r2 - 1) / (2 * vc);
    const pz = (r2 + 1) / (2 * vc);
    const p = [G.cosA * rx + G.sinA * ry, -G.sinA * rx + G.cosA * ry, pz];
    return { z: toDisc(p), p };
  }
  if (!(G.Rpx > 0)) return null;
  const u = (x - G.cx) / G.Rpx;
  const v = -(y - G.cy) / G.Rpx;
  const r2 = u * u + v * v;
  const lim = 1 + padPx / G.Rpx;
  if (G.chartId === 2) {
    if (r2 < 0.9998 || r2 > lim * lim) return null;
    const s = Math.sqrt(0.9997 / r2);
    const kx = u * s, ky = v * s;
    const pz = 1 / Math.sqrt(1 - 0.9997);
    const p = [kx * pz, ky * pz, pz];
    return { z: toDisc(p), p };
  }
  if (r2 < 0.9985 || r2 > lim * lim) return null;
  const s = Math.sqrt(0.998 / r2);
  const uc = u * s, vc = v * s;
  return { z: [uc, vc], p: fromDisc(uc, vc) };
}

/**
 * Project an ideal boundary null vector X (X[2] > 0) into chart screen info { x, y, atInf, rad, ... }.
 */
export function projectIdeal(G, X) {
  if (G.chartId === 1) {
    const rx = G.cosA * X[0] - G.sinA * X[1];
    const ry = G.sinA * X[0] + G.cosA * X[1];
    const den = X[2] - ry;
    if (den <= 1e-6 * X[2]) {
      return { x: G.cx, y: G.y0 - G.S * X[2], atInf: true, rad: Infinity, horoV: X[2], u: 0 };
    }
    const u = rx / den;
    return { x: G.cx + G.S * u, y: G.y0, atInf: false, rad: G.S / den, u };
  }
  const dl = Math.hypot(X[0], X[1]) || 1;
  const rad = G.chartId === 2 ? G.Rpx / (X[2] * X[2] + 1) : G.Rpx / (X[2] + 1);
  return {
    x: G.cx + (G.Rpx * X[0]) / dl,
    y: G.cy - (G.Rpx * X[1]) / dl,
    atInf: false,
    rad,
  };
}

/**
 * Screen angle (radians, y down) of the crystallographic mark's heading (first column of T * C) at p.
 */
export function markAngleChart(chart, uhpAngle, T, C, p) {
  const c0 = C ? C[0] : 1, c3 = C ? C[3] : 0, c6 = C ? C[6] : 0;
  const v0 = T[0] * c0 + T[1] * c3 + T[2] * c6;
  const v1 = T[3] * c0 + T[4] * c3 + T[5] * c6;
  const v2 = T[6] * c0 + T[7] * c3 + T[8] * c6;
  const c = normChart(chart);
  if (c === 'uhp') {
    const cosA = Math.cos(uhpAngle), sinA = Math.sin(uhpAngle);
    const rx = cosA * p[0] - sinA * p[1];
    const ry = sinA * p[0] + cosA * p[1];
    const vx = cosA * v0 - sinA * v1;
    const vy = sinA * v0 + cosA * v1;
    const den = p[2] - ry;
    const dden = v2 - vy;
    return Math.atan2(dden, vx * den - rx * dden);
  }
  if (c === 'klein') {
    const z = p[2];
    return Math.atan2(-(v1 * z - p[1] * v2), v0 * z - p[0] * v2);
  }
  const w = 1 + p[2];
  return Math.atan2(-(v1 * w - p[1] * v2), v0 * w - p[0] * v2);
}

/**
 * Whether what reaches `r` (the plane's unit) from a place may stand in the half-plane's picture, or within `pad` px of it:
 * the place at `x` px across, where the plane's unit has `k` px, which is also how high it stands over the rim. All that is
 * r from it is a circle there, from k e^-r to k e^r over the rim and k sinh r to either side.
 */
export function uhpReachSeen(G, x, k, r, pad = 0) {
  const side = k * Math.sinh(r) + pad;
  return x + side >= 0 && x - side <= G.W && G.y0 - k * Math.exp(-r) + pad >= 0;
}

/** How far the picture's farthest corner lies from the middle, on the disc and on Klein's chart: Infinity where it lies outside them. */
export function cornerRadius(G) {
  if (G.chartId === 1) return Infinity;
  const r = Math.hypot(Math.max(G.cx, G.W - G.cx), Math.max(G.cy, G.H - G.cy)) / G.Rpx;
  return r < 0.99 ? (G.chartId === 2 ? 1 : 2) * Math.atanh(r) : Infinity;
}

/**
 * Hyperbolic scene radius needed to cover the chart viewport.
 */
export function viewRadius(G) {
  if (G.chartId === 1) {
    const uMax = G.W / (2 * G.S);
    const vMinRes = 3.2 / G.S;
    const vMinScr = G.y0 > G.H ? ((G.y0 - G.H) / G.S) * 0.65 : 0;
    const vMin = Math.max(vMinRes, vMinScr);
    const vMax = Math.max(1, G.y0 / G.S);
    const zBot = (1 + uMax * uMax) / vMin;
    const zTop = (1 + uMax * uMax + vMax * vMax) / (2 * vMax);
    return Math.min(6.6, Math.acosh(Math.max(1.5, zBot, zTop)));
  }
  if (G.chartId === 2) {
    const zRes = Math.max(1.5, G.Rpx / 3.2);
    const kCorner = Math.hypot(Math.max(G.cx, G.W - G.cx), Math.max(G.cy, G.H - G.cy)) / G.Rpx;
    if (kCorner < 0.96) {
      const kVis = Math.min(0.995, kCorner + 0.08);
      const zCorner = Math.max(Math.cosh(1.8), 1 / Math.sqrt(Math.max(1e-4, 1 - kVis * kVis)));
      return Math.min(5.2, Math.acosh(Math.max(1.5, Math.min(zRes, zCorner))));
    }
    return Math.min(5.2, Math.acosh(zRes));
  }
  const rRes = Math.max(0.5, 1 - 3.2 / G.Rpx);
  const rCorner = Math.hypot(Math.max(G.cx, G.W - G.cx), Math.max(G.cy, G.H - G.cy)) / G.Rpx;
  if (rCorner < 0.99) {
    const rVis = Math.min(rRes, Math.min(0.995, rCorner + 0.08));
    return Math.min(6.6, Math.max(1.8, 2 * Math.atanh(Math.max(0.5, rVis))));
  }
  return Math.min(6.6, 2 * Math.atanh(rRes));
}

/**
 * Hyperbolic reach within which a weave band of half-width `half` stays at least `bandMin` px wide.
 */
export function sightOf(G, half, bandMin = 0.6) {
  if (G.chartId === 1) {
    const uMax = G.W / (2 * G.S);
    return Math.acosh(Math.max(1.01, ((1 + uMax * uMax) * half * G.S) / bandMin));
  }
  if (G.chartId === 2) {
    return Math.acosh(Math.max(1.01, (2 * half * G.Rpx) / bandMin));
  }
  return Math.acosh(Math.max(1.01, (2 * half * G.Rpx) / bandMin - 1));
}

/**
 * How an open funnel shows in the chart G (the 2D painter's funnels, disc-paint-2d.js, and chain-gl's funnel tint,
 * chain-gl-layers.js): the funnel whose cuff is the line of normal n, n towards the pattern. rho is the radius in px
 * its cuff is drawn with: G.S over a = n'z - n'y in the half-plane (n' is n turned by the chart's angle), Rpx over
 * |n z| in the disc, and over the length of (n x, n y) in Klein's. The funnel is not shown (skip) when it lies away
 * from the pattern and its cuff is under 1.5 px; its level lines show from 30 px on, or when it opens towards the
 * pattern. Into out: [skip, showLevels, rho] (1 or 0, 1 or 0, px). Rpx: the disc's radius as the caller has it.
 * Allocates nothing.
 */
export function funnelView(G, n, Rpx, out) {
  if (G.chartId === 1) {
    const a = n[2] - (G.sinA * n[0] + G.cosA * n[1]), rho = G.S / Math.max(1e-9, Math.abs(a));
    out[0] = a < 0 && rho < 1.5 ? 1 : 0;
    out[1] = rho >= 30 || a >= 0 ? 1 : 0;
    out[2] = rho;
  } else {
    const rho = Rpx / Math.max(1e-9, G.chartId === 2 ? Math.hypot(n[0], n[1]) : Math.abs(n[2]));
    out[0] = rho < 1.5 && n[2] < 0 ? 1 : 0;
    out[1] = rho >= 30 || n[2] >= 0 ? 1 : 0;
    out[2] = rho;
  }
  return out;
}

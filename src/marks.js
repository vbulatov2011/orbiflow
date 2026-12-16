// marks.js — crystallographic order marks (2-lens, 3..9 n-gons, >=10 ring/badge) and shared mirror ink palette.
// Angles follow each copy's frame (`framesOf`), so orientations evolve continuously under sliders and re-cutting.

import { BAND_ID, bandCurve, bandLineScale } from './chart.js';

const TAU = 2 * Math.PI;
/** Max mark screen radius (px). */
export const MARK_MAX = 5;
/** How strong a mark's ink is: the picture is the chainmail's, and the marks say where its points are, quietly. */
export const MARK_FADE = 0.5;
/** A mark's radius on the surface is at most this (0.08 of a unit of length), and at least MARK_UNIT_MIN. */
export const MARK_UNIT = 0.08, MARK_UNIT_MIN = 0.025;
/** Of the way from a point to the nearest wall of its cell, a mark's radius takes this share at most. */
export const MARK_ROOM = 0.25;
/**
 * A mark's radius (px) where the picture shows `k` px to a unit of length (disc.js, scaleAt): `unit` of a unit
 * (MARK_UNIT, or less where the point has little room: markUnits), and no more than MARK_MAX. So the copies about the
 * middle of a picture are all of one size, as on that page, and the ones towards the rim shrink with everything else
 * there.
 */
export const markRadius = (k, unit = MARK_UNIT) => Math.max(0.7, Math.min(MARK_MAX, unit * k));

/**
 * How large each point's mark may be, on the surface: MARK_ROOM of the way to the nearest wall of its cell, taken as
 * half the way to the nearest other marked point of the picture's list (a copy of another cone point or of itself, a
 * mirror's corner), and MARK_UNIT at most. (A cusp and a handle's waist are listed by one place a turn, where their
 * commas stand: places of no meaning to a neighbour, so they are not counted. On 23∞ the cusp's stood 0.15 from the
 * point of order 3 and shrank its triangle to a speck.) On 3333 every point has room and its mark is 0.08 of a
 * unit; on 237, whose points of orders 2 and 3 are 0.28 apart, theirs are 0.036.
 * Read off the copy of each point nearest the picture's middle; every copy has the same answer, and it moves smoothly
 * with every Length and Twist, so no mark changes size at a stroke.
 *   cones   the picture's list [{ f, p, port?, corner? }] (p: a point of the hyperboloid, or of the plane)
 *   count   how many features and corners there are
 *   hyp     the disc (true) or the plane
 * Returns [unit for f = 0 .. count - 1] (MARK_UNIT for one that has no copy in the list).
 */
export function markUnits(cones, count, hyp) {
  const first = new Array(count).fill(null), units = new Array(count).fill(MARK_UNIT);
  const off = hyp ? (p) => p[2] : (p) => p[0] * p[0] + p[1] * p[1];
  for (const c of cones) { if (c.port && !c.corner) continue; const b = first[c.f]; if (!b || off(c.p) < off(b.p)) first[c.f] = c; }
  for (let f = 0; f < count; f++) {
    const c = first[f];
    if (!c) continue;
    const p = c.p;
    let best = Infinity;
    if (hyp) { for (const e of cones) { if (e === c || (e.port && !e.corner)) continue; const q = e.p, B = p[2] * q[2] - p[0] * q[0] - p[1] * q[1]; if (B > 1 + 1e-9 && B < best) best = B; } }
    else for (const e of cones) { if (e === c || (e.port && !e.corner)) continue; const q = e.p, B = (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2; if (B > 1e-12 && B < best) best = B; }
    if (best === Infinity) continue;
    const d = hyp ? Math.acosh(best) : Math.sqrt(best);
    units[f] = Math.max(MARK_UNIT_MIN, Math.min(MARK_UNIT, (MARK_ROOM * d) / 2));
  }
  return units;
}
/** Is it an order a mark is drawn for? (2, 3, 4, ...; not a cusp's, not an end of a handle) */
export const marked = (n) => Number.isFinite(n) && n >= 2;
/** Orders at or above this render as a clean ring (plus crisp integer badge when radius >= MARK_BADGE_R). */
export const MARK_RING_MIN = 10;
/** Minimum screen radius (px) at which an integer badge ('13', '30') is drawn inside/over a ring mark. */
export const MARK_BADGE_R = 1.5;
/** Does this order render as a ring (+ optional integer badge) instead of an n-gon? */
export const isRingOrder = (n) => marked(n) && n >= MARK_RING_MIN;
/** A triangle is drawn a little larger than the other polygons, a lens longer than it is wide (see markShape). */
export const cornerRadius = (n, r) => r * (n === 3 ? 1.25 : 1.08);
export const LENS_LONG = 1.25, LENS_WIDE = 0.95;

/**
 * A marked point's shape, added to a path (a Path2D or a canvas's context): a lens for order 2 (its long axis along
 * `ang`), a regular n-gon with a corner along `ang` for 3..9, and a clean hollow ring for n >= 10 (opposite-winding
 * outer and inner circles so nonzero fill draws a crisp ring without overlapping a 30-gon's edges).
 * r: the mark's radius, px; ang: on the screen (y down).
 */
export function markShape(path, n, x, y, r, ang) {
  if (n === 2) {
    const ux = Math.cos(ang), uy = Math.sin(ang), a1 = LENS_LONG * r, w = LENS_WIDE * r;
    path.moveTo(x + a1 * ux, y + a1 * uy);
    path.quadraticCurveTo(x - w * uy, y + w * ux, x - a1 * ux, y - a1 * uy);
    path.quadraticCurveTo(x + w * uy, y - w * ux, x + a1 * ux, y + a1 * uy);
    path.closePath();
  } else if (n >= MARK_RING_MIN) {
    const ro = cornerRadius(n, r), ri = ro * 0.56;
    if (typeof path.arc === 'function') {
      path.moveTo(x + ro, y);
      path.arc(x, y, ro, 0, TAU, false);
      path.closePath();
      path.moveTo(x + ri, y);
      path.arc(x, y, ri, 0, TAU, true);
      path.closePath();
    } else {
      const segs = 24;
      for (let k = 0; k < segs; k++) { const a = (TAU * k) / segs, qx = x + ro * Math.cos(a), qy = y + ro * Math.sin(a); if (k) path.lineTo(qx, qy); else path.moveTo(qx, qy); }
      path.closePath();
      for (let k = segs - 1; k >= 0; k--) { const a = (TAU * k) / segs, qx = x + ri * Math.cos(a), qy = y + ri * Math.sin(a); if (k === segs - 1) path.moveTo(qx, qy); else path.lineTo(qx, qy); }
      path.closePath();
    }
  } else {
    const rr = cornerRadius(n, r);
    for (let k = 0; k < n; k++) { const a = ang + (TAU * k) / n, qx = x + rr * Math.cos(a), qy = y + rr * Math.sin(a); if (k) path.lineTo(qx, qy); else path.moveTo(qx, qy); }
    path.closePath();
  }
}

/** A turn mark's tails, in shares of the mark's radius: how long (the Tables' proportions for 3, 4 and 6), how wide, and how far inside the core they begin. */
export const tailLong = (n) => (n === 3 ? 0.82 : n === 4 ? 0.68 : 0.62);
export const TAIL_WIDE = 0.175, TAIL_INSET = 0.167;

/**
 * The tails that give a turn's mark its sense, as the International Tables for Crystallography draw a screw axis
 * (and his catalogue of polar groups after them): at every corner of the core a straight bar that prolongs the side
 * arriving there, the corners taken the way of the turn, so that the mark is a pinwheel whose tails point the way
 * the turn goes. A half turn goes neither way and has none. A mark of order ten or more is a ring (markShape): six
 * tails leave it along the ring.
 *   n      the turn's order
 *   r, ang the mark's radius and its heading, as markShape takes them (px; on the screen, y down)
 *   sense  +1: the turn is counter-clockwise on the screen; -1: clockwise; 0: none
 * Returns one four-cornered figure a tail, [[x, y] × 4]: its first side lies along the core's side, from just
 * inside the corner to the tail's end; the other long side is on the core's side of it.
 */
export function turnTails(n, x, y, r, ang, sense) {
  if (!(n >= 3) || !sense || !(r > 0)) return [];
  const ring = n >= MARK_RING_MIN, m = ring ? 6 : n, rr = cornerRadius(n, r), s = sense > 0 ? 1 : -1;
  const side = 2 * rr * Math.sin(Math.PI / m), long = Math.min(tailLong(n) * r, 0.9 * side), wide = TAIL_WIDE * r, inset = TAIL_INSET * r;
  const out = [];
  for (let k = 0; k < m; k++) {
    const a = ang + (TAU * k) / m, vx = x + rr * Math.cos(a), vy = y + rr * Math.sin(a);
    let dx, dy;
    if (ring) {
      // (along the ring, the way of the turn: counter-clockwise on a screen with y down is the way the angle falls)
      dx = s * Math.sin(a); dy = -s * Math.cos(a);
    } else {
      // (the corner before this one, going round the way of the turn: the side from it arrives here)
      const b = a + (s * TAU) / m, px = x + rr * Math.cos(b), py = y + rr * Math.sin(b), l = Math.hypot(vx - px, vy - py);
      dx = (vx - px) / l; dy = (vy - py) / l;
    }
    // (the tail's body hangs on the core's side of the side's line)
    let nx = -dy, ny = dx;
    if (nx * (vx - x) + ny * (vy - y) > 0) { nx = -nx; ny = -ny; }
    const x0 = vx - dx * inset, y0 = vy - dy * inset, x1 = vx + dx * long, y1 = vy + dy * long;
    out.push([[x0, y0], [x1, y1], [x1 + nx * wide, y1 + ny * wide], [x0 + nx * wide, y0 + ny * wide]]);
  }
  return out;
}

/**
 * Draw a clean ring + crisp integer badge ('13', '30', ...) for orders n >= MARK_RING_MIN at readable radius
 * (r >= MARK_BADGE_R). Returns true if the badge was drawn, or false when n < 10 or r < MARK_BADGE_R (the caller
 * draws the plain ring via markShape when small).
 */
export function markBadge(ctx, n, x, y, r, ink, bg = null) {
  if (!isRingOrder(n) || !(r >= MARK_BADGE_R)) return false;
  const label = String(Math.round(n));
  const br = Math.max(r * 1.85, label.length >= 2 ? 7.8 : 6.4);
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, br, 0, TAU);
  if (bg) { ctx.fillStyle = bg; ctx.fill(); }
  ctx.strokeStyle = ink;
  ctx.lineWidth = Math.max(1.15, Math.min(1.55, r * 0.28));
  ctx.stroke();
  ctx.fillStyle = ink;
  const fontPx = Math.max(7.2, Math.min(10.5, br * (label.length >= 2 ? 0.92 : 1.15)));
  ctx.font = `600 ${fontPx.toFixed(1)}px system-ui, -apple-system, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x, y + 0.45);
  ctx.restore();
  return true;
}

/**
 * Which way the mark at one copy of a point is turned on the screen (radians, y down).
 *   hyp   the Poincare disc (true) or the plane
 *   T     the copy's frame (pattern.js scene: it carries the point's own pair of pants there)
 *   C     the point's own frame in that pair of pants (framesOf), or null: T's own heading
 *   p     where the copy is (a point of the hyperboloid, or of the plane)
 * The heading is the first column of T C, a tangent vector at p. The disc keeps angles, so its picture there is
 * that vector pushed through the disc's map (x, y) = (p0, p1) / (1 + p2).
 */
export function markAngle(hyp, T, C, p) {
  const c0 = C ? C[0] : 1, c3 = C ? C[3] : 0, c6 = C ? C[6] : 0;
  const v0 = T[0] * c0 + T[1] * c3 + T[2] * c6, v1 = T[3] * c0 + T[4] * c3 + T[5] * c6;
  if (!hyp) return Math.atan2(-v1, v0);
  const v2 = T[6] * c0 + T[7] * c3 + T[8] * c6, w = 1 + p[2];
  return Math.atan2(-(v1 * w - p[1] * v2), v0 * w - p[0] * v2);
}

/**
 * The same shape as an SVG path, about (0, 0), for a mark that stands in a line of text or beside a name (the
 * figure's tips), as it is printed in a table of symbols: a lens lying on its side, a triangle or a pentagon with a
 * corner up, a square or a hexagon standing on a side, or a crisp ring for orders >= 10.
 */
export function markPath(n, r) {
  const f = (v) => String(Math.round(v * 100) / 100);
  if (n === 2) { const a1 = LENS_LONG * r, w = LENS_WIDE * r; return `M${f(a1)} 0Q0 ${f(w)} ${f(-a1)} 0Q0 ${f(-w)} ${f(a1)} 0Z`; }
  if (n >= MARK_RING_MIN) {
    const ro = cornerRadius(n, r), ri = ro * 0.56;
    const roS = f(ro), riS = f(ri), nroS = f(-ro), nriS = f(-ri);
    return `M${roS} 0A${roS} ${roS} 0 1 0 ${nroS} 0A${roS} ${roS} 0 1 0 ${roS} 0ZM${riS} 0A${riS} ${riS} 0 1 1 ${nriS} 0A${riS} ${riS} 0 1 1 ${riS} 0Z`;
  }
  const rr = cornerRadius(n, r), pts = [];
  const a0 = -Math.PI / 2 + (n % 2 ? 0 : Math.PI / n);
  for (let k = 0; k < n; k++) { const a = a0 + (TAU * k) / n; pts.push(f(rr * Math.cos(a)) + ' ' + f(rr * Math.sin(a))); }
  return 'M' + pts.join('L') + 'Z';
}

// Mirror-line RGBA inks shared by 2D canvas and WebGL renderers (night/day and over-fluid variants).
export const MIRROR_INK = {
  night: [150, 160, 168, 0.62],
  day: [70, 84, 104, 0.75],
  nightFluid: [210, 222, 232, 0.44],
  dayFluid: [50, 64, 82, 0.4],
};
/** The ink as CSS. fluid: over the Fluid or the Jets. */
export const mirrorInk = (dark, fluid = false) => { const c = MIRROR_INK[(dark ? 'night' : 'day') + (fluid ? 'Fluid' : '')]; return `rgba(${c[0]},${c[1]},${c[2]},${c[3]})`; };
/** The ink as four numbers from 0 to 1, as the WebGL renderer takes a colour. */
export const mirrorInk4 = (dark, fluid = false) => { const c = MIRROR_INK[(dark ? 'night' : 'day') + (fluid ? 'Fluid' : '')]; return [c[0] / 255, c[1] / 255, c[2] / 255, c[3]]; };

// Translation-generator RGBA inks (cool teal/cyan, distinct from neutral mirrors and warm dashed glides).
export const TRANS_INK = {
  night: [128, 214, 210, 0.74],
  day: [20, 114, 118, 0.72],
  nightFluid: [148, 228, 224, 0.68],
  dayFluid: [16, 102, 108, 0.66],
};
/** Translation-generator ink as CSS. */
export const transInk = (dark, fluid = false) => { const c = TRANS_INK[(dark ? 'night' : 'day') + (fluid ? 'Fluid' : '')]; return `rgba(${c[0]},${c[1]},${c[2]},${c[3]})`; };
/** Translation-generator ink as four numbers from 0 to 1 for WebGL. */
export const transInk4 = (dark, fluid = false) => { const c = TRANS_INK[(dark ? 'night' : 'day') + (fluid ? 'Fluid' : '')]; return [c[0] / 255, c[1] / 255, c[2] / 255, c[3]]; };

/** Default screen size (CSS px) and minimum curve length (CSS px) for directional generator arrowheads. */
export const ARROW_SIZE = 7.2;
export const ARROW_MIN_LEN = 14;

/**
 * Append a crisp filled directional dart arrowhead at screen position (x, y) pointing along unit vector (ux, uy).
 * Proportions match the GLSL arrowhead SDF in CONE_FS (`n = -1`).
 */
export function arrowHeadPath(path, x, y, ux, uy, size = ARROW_SIZE) {
  const tip = 0.58 * size, back = -0.46 * size, notch = -0.20 * size, halfW = 0.44 * size;
  const nx = -uy, ny = ux;
  path.moveTo(x + tip * ux, y + tip * uy);
  path.lineTo(x + back * ux + halfW * nx, y + back * uy + halfW * ny);
  path.lineTo(x + notch * ux, y + notch * uy);
  path.lineTo(x + back * ux - halfW * nx, y + back * uy - halfW * ny);
  path.closePath();
}

/**
 * Compute evenly spaced directional arrowhead placements `[{ x, y, ux, uy, ang }]` along a screen polyline
 * `pts = [[x, y], ...]`, respecting `forward` orientation and `minLen` / `spacing` / `edgeMargin` in CSS px.
 */
export function polylineArrowPlacements(pts, { spacing = 78, minLen = ARROW_MIN_LEN, edgeMargin = 14, forward = true, midOnly = false } = {}) {
  if (!pts || pts.length < 2) return [];
  const cum = new Float64Array(pts.length);
  for (let i = 1; i < pts.length; i++) {
    cum[i] = cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  }
  const total = cum[pts.length - 1];
  if (!(total >= minLen)) return [];
  const targets = [];
  if (midOnly || total < Math.max(spacing * 1.35, 2 * edgeMargin + 12)) {
    targets.push(0.5 * total);
  } else {
    const usable = total - 2 * edgeMargin;
    const count = Math.max(2, Math.floor(usable / spacing) + 1);
    const step = usable / (count - 1);
    for (let k = 0; k < count; k++) targets.push(edgeMargin + k * step);
  }
  const dirSign = forward ? 1 : -1;
  const out = [];
  let seg = 0;
  for (const s of targets) {
    while (seg + 1 < cum.length - 1 && cum[seg + 1] < s) seg++;
    const s0 = cum[seg], s1 = cum[seg + 1], dl = s1 - s0;
    if (!(dl > 1e-6)) continue;
    const t = Math.max(0, Math.min(1, (s - s0) / dl));
    const ax = pts[seg][0], ay = pts[seg][1], bx = pts[seg + 1][0], by = pts[seg + 1][1];
    const ux = dirSign * ((bx - ax) / dl), uy = dirSign * ((by - ay) / dl);
    out.push({ x: ax + t * (bx - ax), y: ay + t * (by - ay), ux, uy, ang: Math.atan2(uy, ux) });
  }
  return out;
}

/** Append arrowheads along a screen polyline `pts` into `path`. Returns number of arrowheads placed. */
export function traceArrowHeadsOnPolyline(path, pts, opts = {}) {
  const size = opts.size !== undefined ? opts.size : ARROW_SIZE;
  const list = polylineArrowPlacements(pts, opts);
  for (let i = 0; i < list.length; i++) arrowHeadPath(path, list[i].x, list[i].y, list[i].ux, list[i].uy, size);
  return list.length;
}

/**
 * Compact horocyclic arc parameters for a cusp dot at screen `(x, y)` with inward normal `(ix, iy)` and
 * standard horocycle screen radius `rad`. Returns null if the cusp is too small to draw an arc cleanly.
 */
export function cuspArcParams(x, y, ix, iy, rad, cw = false) {
  if (!(rad >= 5)) return null;
  const hR = Math.max(5.5, Math.min(13.5, 0.42 * rad));
  const cx = x + hR * ix, cy = y + hR * iy;
  const base = Math.atan2(-iy, -ix), span = 0.78;
  const a0 = base - span, a1 = base + span;
  const tipAng = cw ? a0 : a1;
  // Screen y is down, so angle increasing is clockwise? Let's keep tangent exact: d/da (cos a, sin a) = (-sin a, cos a).
  const tx = (cw ? 1 : -1) * Math.sin(tipAng), ty = (cw ? -1 : 1) * Math.cos(tipAng);
  return {
    cx, cy, hR, a0, a1, anticlockwise: cw,
    tipX: cx + hR * Math.cos(tipAng), tipY: cy + hR * Math.sin(tipAng),
    ux: tx, uy: ty, tipAng: Math.atan2(ty, tx),
  };
}

/** Append a compact cusp-rotation horocyclic arc + directional arrowhead into `arcPath` and `headPath`. */
export function traceCuspArrow(arcPath, headPath, x, y, ix, iy, rad, { size = 5.4, cw = false } = {}) {
  const p = cuspArcParams(x, y, ix, iy, rad, cw);
  if (!p) return false;
  if (cw) {
    arcPath.moveTo(p.cx + p.hR * Math.cos(p.a1), p.cy + p.hR * Math.sin(p.a1));
    arcPath.arc(p.cx, p.cy, p.hR, p.a1, p.a0, true);
  } else {
    arcPath.moveTo(p.cx + p.hR * Math.cos(p.a0), p.cy + p.hR * Math.sin(p.a0));
    arcPath.arc(p.cx, p.cy, p.hR, p.a0, p.a1, false);
  }
  arrowHeadPath(headPath, p.tipX, p.tipY, p.ux, p.uy, size);
  return true;
}

/**
 * Liang-Barsky clip of directed segment `(ax, ay) -> (bx, by)` against axis-aligned rectangle `[x0, y0, x1, y1]`.
 * Returns `[[cx0, cy0], [cx1, cy1]]` or `null` if outside.
 */
export function clipSegmentRect(ax, ay, bx, by, x0, y0, x1, y1) {
  const dx = bx - ax, dy = by - ay;
  let t0 = 0, t1 = 1;
  const checks = [[-dx, ax - x0], [dx, x1 - ax], [-dy, ay - y0], [dy, y1 - ay]];
  for (let i = 0; i < 4; i++) {
    const p = checks[i][0], q = checks[i][1];
    if (Math.abs(p) < 1e-12) { if (q < 0) return null; }
    else {
      const r = q / p;
      if (p < 0) { if (r > t1) return null; if (r > t0) t0 = r; }
      else { if (r < t0) return null; if (r < t1) t1 = r; }
    }
  }
  return [[ax + t0 * dx, ay + t0 * dy], [ax + t1 * dx, ay + t1 * dy]];
}

/**
 * Sample visible directed screen runs `[[[x, y], ...], ...]` along a hyperbolic geodesic `n` (MDOT normal)
 * oriented by `orient` (+1/-1) in Disc, UHP, or Klein chart coordinates.
 */
export function hypLineScreenRuns(G, W, H, cx, cy, Rpx, isUhp, isKlein, n, orient = 1) {
  let n0 = n[0], n1 = n[1], n2 = n[2];
  const nn = n0 * n0 + n1 * n1 - n2 * n2;
  if (!(nn > 1e-12)) return [];
  if (Math.abs(nn - 1) > 1e-9) { const k = 1 / Math.sqrt(nn); n0 *= k; n1 *= k; n2 *= k; }
  const sgn = orient < 0 ? -1 : 1;
  const d2 = 1 + n2 * n2, d = Math.sqrt(d2);
  const splitRuns = (pts) => {
    const runs = [];
    let cur = null;
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      const inB = p[0] >= -24 && p[0] <= W + 24 && p[1] >= -24 && p[1] <= H + 24;
      if (inB) {
        if (!cur) cur = [];
        cur.push(p);
      } else if (cur) {
        if (cur.length >= 2) runs.push(cur);
        cur = null;
      }
    }
    if (cur && cur.length >= 2) runs.push(cur);
    return runs;
  };
  if (G && G.chartId === BAND_ID) {
    if (!bandLineScale(G, [n0, n1, n2], 24)) return [];
    const pts = bandCurve(G, [n0, n1, n2], 0, 24);
    if (sgn < 0) pts.reverse();
    return splitRuns(pts);
  }
  if (isUhp) {
    const nx = G.cosA * n0 - G.sinA * n1, ny = G.sinA * n0 + G.cosA * n1, nz = n2;
    const a = nz - ny, b = nz + ny;
    if (Math.abs(a) < 1e-3) {
      if (Math.abs(nx) < 1e-6) return [];
      const vTop = (G.y0 + 12) / G.S, N = 16, pts = [];
      const up = sgn * nx < 0;
      const lineX = (v) => G.cx + G.S * ((b + a * v * v) / (nx + (nx >= 0 ? 1 : -1) * Math.sqrt(Math.max(0, 1 - a * a * v * v))));
      for (let i = 0; i <= N; i++) {
        const v = up ? (vTop * i) / N : (vTop * (N - i)) / N;
        pts.push([lineX(v), G.y0 - G.S * v]);
      }
      return splitRuns(pts);
    }
    const sx = G.cx + G.S * (nx / a), rPx = G.S / Math.abs(a);
    if (sx + rPx < -12 || sx - rPx > W + 12 || rPx < 8) return [];
    const lr = sgn * a < 0; // true => left-to-right (th: PI -> 0), false => right-to-left (0 -> PI)
    let tMin = 0, tMax = Math.PI;
    if (rPx > Math.max(W, H)) {
      const dx = W * 0.5 - sx, dy = G.y0 - H * 0.5, D = Math.hypot(dx, dy);
      const Rv = 0.65 * Math.hypot(W, H) + 32;
      if (Math.abs(D - rPx) > Rv) return [];
      const thC = Math.atan2(dy, -dx); // wait: on screen y = G.y0 - r*sin(th), x = sx + r*cos(th)
      const thScreen = Math.atan2(G.y0 - H * 0.5, W * 0.5 - sx);
      const cVal = (D * D + rPx * rPx - Rv * Rv) / (2 * Math.max(1e-9, D * rPx));
      if (cVal > -1) {
        const sp = Math.acos(Math.max(-1, Math.min(1, cVal)));
        tMin = Math.max(0, thScreen - sp);
        tMax = Math.min(Math.PI, thScreen + sp);
        if (!(tMax > tMin)) return [];
      }
      void thC;
    }
    const N = Math.max(6, Math.min(72, Math.ceil((rPx * (tMax - tMin)) / 14)));
    const pts = [];
    for (let i = 0; i <= N; i++) {
      const th = lr ? (tMax - ((tMax - tMin) * i) / N) : (tMin + ((tMax - tMin) * i) / N);
      pts.push([sx + rPx * Math.cos(th), G.y0 - rPx * Math.sin(th)]);
    }
    return splitRuns(pts);
  }
  const ax = cx + (Rpx * (n2 * n0 - sgn * n1)) / d2, ay = cy - (Rpx * (n2 * n1 + sgn * n0)) / d2;
  const bx = cx + (Rpx * (n2 * n0 + sgn * n1)) / d2, by = cy - (Rpx * (n2 * n1 - sgn * n0)) / d2;
  if (isKlein || Math.abs(n2) < 1e-4) {
    const seg = clipSegmentRect(ax, ay, bx, by, -16, -16, W + 16, H + 16);
    return seg ? [seg] : [];
  }
  const ox = cx + (Rpx * n0) / n2, oy = cy - (Rpx * n1) / n2, r = Rpx / Math.abs(n2);
  const angA = Math.atan2(ay - oy, ax - ox), angB = Math.atan2(by - oy, bx - ox);
  const dAng = Math.atan2(Math.sin(angB - angA), Math.cos(angB - angA));
  if (r * Math.abs(dAng) < 14) return [];
  let u0 = 0, u1 = 1;
  if (r * Math.abs(dAng) > 600) {
    const dx = W * 0.5 - ox, dy = H * 0.5 - oy, D = Math.hypot(dx, dy);
    const Rv = 0.65 * Math.hypot(W, H) + 32;
    if (Math.abs(D - r) > Rv) return [];
    const thScreen = Math.atan2(dy, dx);
    const cVal = (D * D + r * r - Rv * Rv) / (2 * Math.max(1e-9, D * r));
    if (cVal > -1) {
      const sp = Math.acos(Math.max(-1, Math.min(1, cVal)));
      const midA = angA + 0.5 * dAng;
      const rel = Math.atan2(Math.sin(thScreen - midA), Math.cos(thScreen - midA));
      const aStart = 0.5 + (rel - sp) / dAng, aEnd = 0.5 + (rel + sp) / dAng;
      u0 = Math.max(0, Math.min(aStart, aEnd));
      u1 = Math.min(1, Math.max(aStart, aEnd));
      if (!(u1 > u0)) return [];
    }
  }
  const arcLen = r * Math.abs(dAng) * (u1 - u0);
  const N = Math.max(6, Math.min(72, Math.ceil(arcLen / 14)));
  const pts = [];
  for (let i = 0; i <= N; i++) {
    const th = angA + (u0 + ((u1 - u0) * i) / N) * dAng;
    pts.push([ox + r * Math.cos(th), oy + r * Math.sin(th)]);
  }
  return splitRuns(pts);
}

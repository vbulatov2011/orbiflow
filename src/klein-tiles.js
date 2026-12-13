// klein-tiles.js — two prints of the pairs of pants: Bricks and Web.
//
// His ask, typed Sun 13 Dec 2026, 10:40 ("add the following views"). A surface with cuffs is cut into pairs of pants,
// and each pair of pants along its three seams into two right-angled hexagons (pants.js); the page walks the copies
// of those hexagons, its tiles (tree.js), for every picture. These two prints are laid tile by tile (layers.js: an
// entry with `tile`), each tile's part given in its hexagon's standard position:
//
//   Bricks  the two hexagons of a pair of pants in a light and a dark tone of the pair's colour, with the ground's
//           colour along their sides for mortar, the cuffs bolder. A twist slides the bricks of one side along the
//           cuff's line.
//   Web     the surface's seams SPUN round its cuffs: each hexagon's two corners at a cuff are moved along the cuff
//           to its end at infinity, every cuff's the same way round the hexagon, which makes of the hexagon a
//           triangle with every corner a cone point or a point at infinity; the triangles in two tones in turn. On
//           a surface without cuffs they are the hexagons themselves. Every side is a geodesic, a straight chord in
//           the Klein disc, out to the circle. A triangle spun round a cuff crosses the hexagons beside that cuff
//           again and again, each time thinner: a tile's part is what the triangles leave in its hexagon, cut out
//           as polygons in the Klein disc (where all of it is straight), the thin ones left out where they would be
//           thinner than a pixel. (Which way a cuff's corners go is a choice. The two sides of a cuff never meet, so
//           each pair of pants is free; going the same way round every hexagon keeps a pair of pants' two triangles
//           as nearly the same size as its shape lets them be, and a hexagon's own symmetry.)
//
// A surface has these prints when it is cut into pairs of pants (hasTiles): a hyperbolic one that is not elementary.
// An open funnel beyond its cuff is no part of any hexagon, and stays the ground's colour.

import { mul, apply, mdot, mcross, dist, I3 } from './hyp.js';
import { geometry } from './tree.js';
import { COLORS } from './signature.js';
import { layered } from './layers.js';

/** How far from a corner its two companions stand (klein-prints.js: what keeps a corner a corner in a painter's curve). */
const COMPANION = 5e-5;
/** How deep into a cusp, beyond its horocycle of length 1, a hexagon is filled. */
const CUSP_DEPTH = 6;
/** A side has a point at every step of this length, so that a chart that bends it has something to bend. */
const SIDE_STEP = 0.5;

/** Has the surface tiles to lay these prints on? */
export const hasTiles = (model) => !!model && model.kind === 'H' && !!model.st && !model.st.elementary;

const toK = (p) => [p[0] / p[2], p[1] / p[2]];
const fromK = (q) => { const s = 1 / Math.sqrt(Math.max(1e-18, 1 - q[0] * q[0] - q[1] * q[1])); return [q[0] * s, q[1] * s, s]; };
/** The point at the distance s from a towards b. */
function toward(a, b, s) {
  const ch = Math.max(1, -mdot(a, b)), d = Math.acosh(ch);
  if (!(d > 1e-12)) return a;
  const w = Math.sinh(d), ka = Math.sinh(d - s) / w, kb = Math.sinh(s) / w;
  return [ka * a[0] + kb * b[0], ka * a[1] + kb * b[1], ka * a[2] + kb * b[2]];
}

/** A polygon's corners with their companions, and points along its long sides: what a strand of straight sides is given as. */
export function cornered(verts, closed = true) {
  const pts = [];
  for (const v of verts) if (!pts.length || dist(pts[pts.length - 1], v) > 1e-9) pts.push(v);
  while (closed && pts.length > 1 && dist(pts[0], pts[pts.length - 1]) <= 1e-9) pts.pop();
  const m = pts.length, out = [];
  for (let i = 0; i < m; i++) {
    const v = pts[i], prev = closed || i > 0 ? pts[(i + m - 1) % m] : null, next = closed || i + 1 < m ? pts[(i + 1) % m] : null;
    if (prev) { const e = Math.min(COMPANION, 0.25 * dist(v, prev)); if (e > 1e-9) out.push(toward(v, prev, e)); }
    out.push(v);
    if (next) {
      const d = dist(v, next), e = Math.min(COMPANION, 0.25 * d);
      if (e > 1e-9) out.push(toward(v, next, e));
      const steps = Math.min(24, Math.floor(d / SIDE_STEP));
      for (let k = 1; k <= steps; k++) out.push(toward(v, next, (d * k) / (steps + 1)));
    }
  }
  return out;
}

/**
 * A hexagon's corners in its standard position, counter-clockwise, a cusp's two taken `depth` beyond its horocycle:
 * { verts, kinds }, kinds[k] what the side from the corner k is: 'cuff', 'seam' or 'tip' (the cut across a cusp).
 */
export function hexPoly(H, depth = CUSP_DEPTH) {
  const verts = [], kinds = [];
  for (let i = 0; i < 3; i++) {
    const e = H.end[i];
    if (e.kind === 'cone') { verts.push(e.P); kinds.push('seam'); continue; }
    if (e.kind === 'cusp') {
      const k = Math.exp(-depth), sh = Math.sinh(depth), deep = (p) => [k * p[0] + sh * e.X[0], k * p[1] + sh * e.X[1], k * p[2] + sh * e.X[2]];
      verts.push(deep(e.a)); kinds.push('tip');
      verts.push(deep(e.b)); kinds.push('seam');
      continue;
    }
    verts.push(e.a); kinds.push('cuff');
    verts.push(e.b); kinds.push('seam');
  }
  return { verts, kinds };
}

const fill = (pts, more) => Object.assign(pts, { open: false, look: 'fill', h: 0.1 }, more);
const tileLayer = (strands, geo, y, par, reach, tone) => Object.assign(strands, { strands: true, reach, tile: 2 * y + par, Ci: geo.Ci[y], at: geo.hex[y].centre }, tone);
// (a tile's reach: its hexagon's, as far as it is cut off for measuring. What of a cusp lies beyond is thin.)
const reachOf = (H) => H.radius;

/** Bricks: the mortar's lines, half the width on the surface and the width on the screen at most (px): a seam's and a cuff's. */
export const MORTAR = { seam: { rib: 0.006, wmax: 1.4 }, cuff: { rib: 0.013, wmax: 3 } };
const BRICK_TONES = [{ mix: ['light', 0.34] }, { mix: ['dark', 0.3] }];

/**
 * Bricks, as a collar for the n features of `model` (none of which has an entry of its own): for each pair of pants
 * its two hexagons in two tones of its colour, and the mortar over them.
 */
export function bricksOf(model, n) {
  if (!hasTiles(model)) return [];
  const geo = geometry(model.st), under = [], over = [];
  for (let y = 0; y < geo.hex.length; y++) {
    const H = geo.hex[y];
    if (H.flat) continue;
    const { verts, kinds } = hexPoly(H), reach = reachOf(H), ink = COLORS[y % COLORS.length];
    const body = fill(cornered(verts, true)), lines = [];
    for (let k = 0; k < verts.length; k++) {
      if (kinds[k] === 'tip') continue;
      const a = verts[k], b = verts[(k + 1) % verts.length];
      if (!(dist(a, b) > 1e-6)) continue;
      const pts = cornered([a, b], false);
      lines.push(Object.assign(pts, { open: true, look: 'plain', h: 0.1, ...MORTAR[kinds[k]] }));
    }
    for (const par of [0, 1]) {
      under.push(tileLayer([body], geo, y, par, reach, { ink, ...BRICK_TONES[par] }));
      if (lines.length) over.push(tileLayer(lines.slice(), geo, y, par, reach, { ink: 'ground' }));
    }
  }
  return layered(new Array(n).fill(null), under.concat(over));
}

/** Web: a piece thinner than this is left out, and so is a triangle's whole part beyond `WEB_MOST` triangles a tile. */
export const WEB_THIN = 0.0025, WEB_MOST = 420;
/** Web: the widths its pieces are sorted by, each class drawn only where its widest piece is a pixel or two wide. */
const WEB_CLASSES = [0.125, 0.03125, 0.0078125];
const WEB_TONES = [{ mix: ['light', 0.5] }, { mix: ['dark', 0.52] }];

/**
 * Which end of a cuff's line the triangle of the tile (y, par) has its corner at: +1, the end the cuff's side of
 * the hexagon heads to (pants.js: from the foot a to the foot b, the hexagon on the left), so that every cuff of a
 * hexagon is spun the same way round it; 0, the cuff is not spun there. The other hexagon of the pair of pants is
 * this one's image in a seam, and has the same end.
 *
 * A pair of pants that lies across a mirror of the surface (a collar's top: its end 1 the `twin` of its end 0) has
 * a hexagon that the mirror turns over onto itself (tree.js, stepOf's `flip`), and a walk may reach it either way
 * up: its part has to be its own image there. So its end 1 is spun as the mirror's image of its end 0, and its end
 * 2, which the mirror crosses, is not spun: there the hexagon keeps its two corners, and the triangle has four.
 */
export function spinOf(geo, y, i, par) {
  const pp = geo.st.pants[y];
  if (pp[1].twin && i === 2) return 0;
  const s = pp[i].twin ? -1 : 1;
  return par ? -s : s;
}

/**
 * The corners of the spun triangle of the tile (y, par), in the hexagon's standard position and its order: vectors
 * (a point, or a null vector for a point at infinity). Three, or four where a cuff is not spun (spinOf).
 */
export function spunCorners(geo, y, par) {
  const out = [];
  geo.hex[y].end.forEach((e, i) => {
    if (e.kind === 'cone') out.push(e.P);
    else if (e.kind === 'cusp') out.push(e.X);
    else { const s = spinOf(geo, y, i, par); if (s) out.push(apply(e.K, [s, 0, 1])); else out.push(e.a, e.b); }
  });
  return out;
}

/** A convex polygon of the plane cut by the half plane on the left of a -> b. */
function cut(poly, a, b) {
  const out = [], ex = b[0] - a[0], ey = b[1] - a[1], m = poly.length;
  for (let i = 0; i < m; i++) {
    const p = poly[i], q = poly[(i + 1) % m];
    const dp = ex * (p[1] - a[1]) - ey * (p[0] - a[0]), dq = ex * (q[1] - a[1]) - ey * (q[0] - a[0]);
    if (dp >= 0) out.push(p);
    if ((dp > 0 && dq < 0) || (dp < 0 && dq > 0)) { const t = dp / (dp - dq); out.push([p[0] + t * (q[0] - p[0]), p[1] + t * (q[1] - p[1])]); }
  }
  return out;
}
const areaK = (poly) => { let s = 0; for (let i = 0; i < poly.length; i++) { const p = poly[i], q = poly[(i + 1) % poly.length]; s += p[0] * q[1] - q[0] * p[1]; } return 0.5 * s; };

/** How wide a convex polygon of the hyperbolic plane is where it is narrowest: across, from its longest sides' lines. */
function widthOf(pts) {
  let best = Infinity;
  const m = pts.length;
  for (let i = 0; i < m; i++) {
    const a = pts[i], b = pts[(i + 1) % m];
    if (!(dist(a, b) > 1e-9)) continue;
    const n = mcross(a, b), l2 = mdot(n, n);
    if (!(l2 > 1e-24)) continue;
    const k = 1 / Math.sqrt(l2);
    let far = 0;
    for (let j = 0; j < m; j++) { const d = Math.abs(mdot(pts[j], n)) * k; if (d > far) far = d; }
    far = Math.asinh(far);
    if (far < best) best = far;
  }
  return Number.isFinite(best) ? best : 0;
}

/**
 * What the spun triangles leave in the hexagon of the tile (y, par): [{ pts, tone, width }], pts a convex polygon's
 * corners on the plane, tone 0 or 1 (the triangle's own tile's side of its pair of pants). The triangles are walked
 * from the tile's own across the seams, as far as they still meet the hexagon.
 */
export function webPieces(geo, y, par) {
  const H = geo.hex[y];
  if (H.flat) return [];
  const hexK = hexPoly(H).verts.map(toK), corners = [spunCorners(geo, y, 0), spunCorners(geo, y, 1)];
  const pieces = [], seen = new Set(), queue = [{ M: I3, q: par, depth: 0 }];
  const keyOf = (M, q) => { const c = apply(M, H.centre); return q + ':' + Math.round((c[0] / c[2]) * 1e9) + ',' + Math.round((c[1] / c[2]) * 1e9); };
  seen.add(keyOf(I3, par));
  for (let head = 0; head < queue.length && head < WEB_MOST; head++) {
    const node = queue[head];
    let poly = corners[node.q].map((c) => {
      const v = apply(node.M, c), x = v[0] / v[2], yy = v[1] / v[2], r = Math.hypot(x, yy), lim = 1 - 1e-9;
      return r > lim ? [(x * lim) / r, (yy * lim) / r] : [x, yy];
    });
    // (a tile turned over has its triangle the other way round)
    if (areaK(poly) < 0) poly.reverse();
    for (let k = 0; k < hexK.length && poly.length >= 3; k++) poly = cut(poly, hexK[k], hexK[(k + 1) % hexK.length]);
    let width = 0, pts = null;
    if (poly.length >= 3 && areaK(poly) > 1e-13) { pts = poly.map(fromK); width = widthOf(pts); }
    if (pts && width >= WEB_THIN) pieces.push({ pts, tone: node.q, width });
    if (!(pts && width >= WEB_THIN / 4) && node.depth > 2) continue;
    for (let k = 0; k < 3; k++) {
      const M = mul(node.M, H.refl[k]), q = 1 - node.q, key = keyOf(M, q);
      if (seen.has(key)) continue;
      seen.add(key);
      queue.push({ M, q, depth: node.depth + 1 });
    }
  }
  return pieces;
}

/**
 * Web, as a collar for the n features of `model`: for each tile its hexagon in the pair of pants' own colour, which
 * stands for the triangles too thin to draw, and over it the triangles' parts in a light and a dark tone of it.
 */
export function webOf(model, n) {
  if (!hasTiles(model)) return [];
  const geo = geometry(model.st), under = [], over = [];
  for (let y = 0; y < geo.hex.length; y++) {
    const H = geo.hex[y];
    if (H.flat) continue;
    const { verts } = hexPoly(H), reach = reachOf(H), ink = COLORS[y % COLORS.length], body = fill(cornered(verts, true));
    for (const par of [0, 1]) {
      under.push(tileLayer([body], geo, y, par, reach, { ink }));
      const groups = new Map();
      for (const piece of webPieces(geo, y, par)) {
        let c = 0;
        while (c < WEB_CLASSES.length && piece.width < WEB_CLASSES[c]) c++;
        const key = piece.tone * 8 + c;
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(fill(cornered(piece.pts, true)));
      }
      for (const tone of [0, 1]) {
        const strands = [];
        for (let c = 0; c <= WEB_CLASSES.length; c++) {
          const parts = groups.get(tone * 8 + c);
          if (!parts || !parts.length) continue;
          // (drawn where the widest of its class is some two pixels wide: chain-gl-layers.js leaves a copy out when
          // 2 e^reach of it is under a pixel)
          // (each part is a filled strand of its own, for a painter that draws them one by one: disc-paint-2d.js)
          strands.push(fill(parts[0].slice(), { parts, ...(c > 0 ? { reach: Math.log(WEB_CLASSES[c - 1] / 4) } : {}) }));
        }
        if (strands.length) over.push(tileLayer(strands, geo, y, par, reach, { ink, ...WEB_TONES[tone] }));
      }
    }
  }
  return layered(new Array(n).fill(null), under.concat(over));
}

/** The collar of a print of the pairs of pants: kind is 'bricks' or 'web'. */
export function tilesOf(model, kind, n) {
  if (kind === 'bricks') return bricksOf(model, n);
  if (kind === 'web') return webOf(model, n);
  throw new Error('tilesOf: no print called ' + kind);
}

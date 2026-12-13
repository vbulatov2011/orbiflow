// domains.js — one TILE of a pattern (a fundamental region of its symmetry group) and how its edges are used.
//
// A domain is { G, verts, edges, at, clear }:
//   G       the geometry (geom.js): sphere, plane or hyperbolic plane
//   verts   the tile's corners, counter-clockwise (the inside is on the left of every edge); edge i runs
//           from verts[i] to verts[i + 1]. A corner may be flat (angle pi): that only splits an edge in two
//   edges   edge i is { mirror: true }        a mirror of the pattern: the neighbouring tile is the mirror image
//                   or { to: j, rev }         glued to edge j. rev = false: by a motion that keeps the plane's
//                                             sense (the two arrows run opposite ways round the tile, a ... a^-1);
//                                             rev = true: by one that turns it over (both the same way, a ... a)
//   at      a point well inside, moved by every symmetry: where the motif is drawn
//   face    (optional, on the sphere) the point that faces the eye at first, when that should not be `at`
//   clear   its distance to the nearest edge
//   cells   (optional) the tile cut into convex pieces [{ verts, at, twin? }], each with a middle point of its own:
//           where a design (motifs.js) puts its marks. Without it the tile is its own one cell
//
// Almost every domain here is built the same way (half()): a polygon P with angles pi / d round an inscribed circle,
// each edge a MIRROR or a SEAM. All mirrors: P is the tile, the group is the kaleidoscope. Otherwise the tile is P
// together with its image in one seam, and every other seam is glued to its own image: by the turn that the two
// seam reflections make together ('s'), or by that turn followed by a flip of the edge ('g', a glide).

import { geometry, kindOfAngles, apply } from './geom.js';

const TAU = 2 * Math.PI;

export function makeDomain(G, verts, edges, extra = {}) {
  const n = verts.length, D = { G, verts, edges, n, ...extra };
  if (!D.at) {
    const s = [0, 0, 0];
    verts.forEach((v, i) => { const w = 1 + 0.31 * Math.sin(1 + 2.3 * i); s[0] += w * v[0]; s[1] += w * v[1]; s[2] += w * v[2]; });
    D.at = G.norm(s);
  }
  D.clear = n ? Math.min(...verts.map((v, i) => G.lineDist(D.at, v, verts[(i + 1) % n]))) : Math.PI / 2;      // no edges: the room is a hemisphere
  return D;
}

/**
 * The polygon with interior angles pi / divs[i] (divs[i] >= 1, not necessarily whole) whose edges all touch one
 * circle about the origin. Which geometry it lives in follows from the angles. Returns { G, verts, r }.
 */
export function inscribed(divs) {
  const half = divs.map((d) => Math.PI / (2 * d));
  const kind = kindOfAngles(divs.map((d) => Math.PI / d)), G = geometry(kind);
  const scale = (r) => (kind === 'S' ? Math.cos(r) : kind === 'H' ? Math.cosh(r) : 1);
  const phiOf = (r) => half.map((a) => Math.asin(Math.min(1, Math.cos(a) / scale(r))));
  const total = (r) => phiOf(r).reduce((s, p) => s + 2 * p, 0);
  let r = 1;
  if (kind === 'H') { let lo = 0, hi = 14; for (let i = 0; i < 90; i++) { const m = (lo + hi) / 2; if (total(m) > TAU) lo = m; else hi = m; } r = (lo + hi) / 2; }
  if (kind === 'S') { let lo = 0, hi = Math.min(...half); for (let i = 0; i < 90; i++) { const m = (lo + hi) / 2; if (total(m) < TAU) lo = m; else hi = m; } r = (lo + hi) / 2; }
  const phi = phiOf(r), verts = [];
  let th = -2 * phi[0] - Math.PI / 2;        // the first edge touches the circle straight below the origin: it lies level
  for (let i = 0; i < divs.length; i++) {
    th += phi[i];
    const c = Math.cos(phi[i]);
    const d = kind === 'S' ? Math.atan2(Math.sin(r), Math.cos(r) * c) : kind === 'H' ? Math.atanh(Math.min(0.9999999, Math.tanh(r) / c)) : r / c;
    verts.push(G.polar(d, th));
    th += phi[i];
  }
  return { G, verts, r };
}

/**
 * half(divs, labels): the polygon with angles pi / divs[i]; labels[i] says what edge i (from corner i to corner
 * i + 1) is: 'm' a mirror, 's' a seam, 'g' a seam glued with a flip. See the head of this file.
 */
export function half(divs, labels) {
  const P = inscribed(divs), G = P.G, V = P.verts, n = V.length;
  const k = labels.findIndex((l) => l !== 'm');
  const extra = { at: G.polar(0.0001, 0.3), cells: [{ verts: V, at: G.polar(0.0001, 0.3) }] };
  if (k < 0) return makeDomain(G, V, labels.map(() => ({ mirror: true })), extra);
  const at = (j) => V[((j % n) + n) % n], lab = (j) => labels[((j % n) + n) % n];
  const rho = G.reflect(at(k), at(k + 1));
  // the tile is two halves, each a convex cell of its own (the second one runs clockwise): the designs fill both
  extra.cells.push({ verts: V.map((v) => apply(rho, v)).reverse(), at: apply(rho, extra.at), twin: true });
  const verts = [], edges = [];
  for (let q = 0; q <= n - 1; q++) verts.push(at(k + 1 + q));                 // P's corners, from the far end of the seam round to its near end
  for (let q = 1; q <= n - 2; q++) verts.push(apply(rho, at(k - q)));         // and back along the mirror image
  const m = 2 * n - 2;
  for (let q = 0; q < m; q++) {
    const e = q <= n - 2 ? k + 1 + q : k - 1 - (q - (n - 1)), l = lab(e);     // which edge of P this is (itself or its image)
    edges.push(l === 'm' ? { mirror: true } : { to: 2 * n - 3 - q, rev: l === 'g' });
  }
  return makeDomain(G, verts, edges, extra);
}

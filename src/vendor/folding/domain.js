// domain.js — the tile of a wallpaper group: Dirichlet domain of a seed, its edge gluings, and the identity warp of a
// plain cut. SPEC 5.1.  Plain ES module; depends only on geom.js and groups.js.
//
//   makeWarp(group)                           -> the identity warp: { amp: 0, identity: true, fwd, inv, vec, jac, ... }
//   clampSeed(group, x, y)                    -> [x, y]
//   buildDomain(group, { seed, metric, warp }) -> Domain
//
// Conventions worth knowing downstream:
//   * Edge half-planes are NORMALISED: (nx, ny) is a Euclidean unit vector, so nx*x + ny*y - c is the signed
//     distance (straight coordinates) from the edge line, negative inside the tile.
//   * inverse(g_i) maps edge i onto its partner j. For an orientation-PRESERVING g (translation, rotation) the
//     direction of travel along the boundary is reversed (start -> end of j); for an orientation-REVERSING g
//     (glide; and trivially a mirror) it is kept (start -> start). `edges[i].rev` says which.

import { inverse, det, isoEquals, polyArea } from './geom.js';
import { elementsNear, symmetryElements, latticeCoords } from './groups.js';

// ---------------------------------------------------------------------------------------------------------------
// Warp
// ---------------------------------------------------------------------------------------------------------------

/**
 * The warp of a plain cut: the identity, { amp: 0, group, peak: 0, jacMin: 1, bend: 0, identity: true, waves: null,
 * fwd(x, y, out), inv(x, y, out), vec(x, y, out), jac(x, y, out4) }: the fields mesh.js, the folds and src/unfold.js
 * read.
 * (Until Sun 13 Dec 2026 it was the amp = 0 case of The Folding's "wavy cut", a diffeomorphism x + amp A v(x)
 * equivariant under the group; the page never asked for a wave, and the field, its waves and the Newton inverse went.)
 */
export function makeWarp(group) {
  return {
    amp: 0, group, peak: 0, jacMin: 1, bend: 0, identity: true, waves: null,
    fwd(x, y, out = [0, 0]) { out[0] = x; out[1] = y; return out; },
    inv(x, y, out = [0, 0]) { out[0] = x; out[1] = y; return out; },
    vec(x, y, out = [0, 0]) { out[0] = 0; out[1] = 0; return out; },
    jac(x, y, out) { if (out) { out[0] = 1; out[1] = 0; out[2] = 0; out[3] = 1; } return 1; },
  };
}

// ---------------------------------------------------------------------------------------------------------------
// Symmetry elements near the central lattice cell (cached per group) and seed clamping
// ---------------------------------------------------------------------------------------------------------------

const symCache = new WeakMap();

function symOf(group) {
  let S = symCache.get(group);
  if (!S) {
    const l1 = Math.hypot(group.e1[0], group.e1[1]), l2 = Math.hypot(group.e2[0], group.e2[1]);
    const el = symmetryElements(group, group.center[0], group.center[1], 1.5 * (l1 + l2));
    S = { mirrors: el.mirrors, centers: el.centers, delta: 0.06 * Math.sqrt(group.domainArea) };
    symCache.set(group, S);
  }
  return S;
}

/** Lattice vector T with p - T in the central cell (lattice coordinates of p - T - center in [-1/2, 1/2]). */
function latticeShift(group, x, y) {
  const st = latticeCoords(group, x - group.center[0], y - group.center[1]);
  const m = Math.round(st[0]), n = Math.round(st[1]);
  return [m * group.e1[0] + n * group.e2[0], m * group.e1[1] + n * group.e2[1]];
}

/** A seed must be two finite numbers, and not so large that a lattice period drowns in their rounding. */
const SEED_LIMIT = 1e9;
const usableSeed = (x, y) => Number.isFinite(x) && Number.isFinite(y) && Math.abs(x) <= SEED_LIMIT && Math.abs(y) <= SEED_LIMIT;

/**
 * Move a seed off the loci where it has a non-trivial stabiliser: at least delta = 0.06 sqrt(domainArea) from every
 * mirror line (pushed along the normal) and every rotation centre (pushed radially). A seed exactly on such a locus
 * is pushed to a fixed generic side. A seed that is already clear is returned unchanged.
 * A seed that is no seed at all (NaN, infinite, beyond 1e9) is replaced by the seed of the group's first preset, so
 * the result is always usable.
 */
export function clampSeed(group, x, y) {
  if (!usableSeed(x, y)) [x, y] = group.presets[0].seed;
  const S = symOf(group);
  if (!S.mirrors.length && !S.centers.length) return [x, y];
  const T = latticeShift(group, x, y);
  let px = x - T[0], py = y - T[1];
  const delta = S.delta, target = delta * (1 + 1e-7), tiny = 1e-9 * Math.sqrt(group.domainArea);
  const nudgeX = px + 0.1 * tiny * 0.3713, nudgeY = py + 0.1 * tiny * 0.9285;
  let moved = false;

  for (let round = 0; round < 4; round++) {
    let changed = false;
    // --- mirrors: exact projection onto the intersection of the half-planes  n_i . x >= c_i  on the seed's own side
    const cons = [];
    let violated = false;
    for (const m of S.mirrors) {
      let nx = -m.uy, ny = m.ux;
      let d = (px - m.px) * nx + (py - m.py) * ny;
      if (Math.abs(d) > 10 * delta) continue;
      if (Math.abs(d) < tiny) d = (nudgeX - m.px) * nx + (nudgeY - m.py) * ny || 1;
      if (d < 0) { nx = -nx; ny = -ny; }
      const c = m.px * nx + m.py * ny + target;
      cons.push([nx, ny, c]);
      if (px * nx + py * ny < m.px * nx + m.py * ny + delta) violated = true;
    }
    if (violated) {
      const feasible = (qx, qy) => cons.every((k) => qx * k[0] + qy * k[1] >= k[2] - 1e-12);
      let best = null, bestD = Infinity;
      const consider = (qx, qy) => {
        const d2 = (qx - px) ** 2 + (qy - py) ** 2;
        if (d2 < bestD && feasible(qx, qy)) { bestD = d2; best = [qx, qy]; }
      };
      for (const k of cons) {
        const s = k[2] - (px * k[0] + py * k[1]);
        if (s > 0) consider(px + s * k[0], py + s * k[1]);
      }
      if (!best) {
        for (let i = 0; i < cons.length; i++) {
          for (let j = i + 1; j < cons.length; j++) {
            const a = cons[i], b = cons[j], dt = a[0] * b[1] - a[1] * b[0];
            if (Math.abs(dt) < 1e-9) continue;
            consider((a[2] * b[1] - a[1] * b[2]) / dt, (a[0] * b[2] - a[2] * b[0]) / dt);
          }
        }
      }
      if (best) { px = best[0]; py = best[1]; changed = true; }
    }
    // --- rotation centres: radial push
    for (const c of S.centers) {
      let dx = px - c.x, dy = py - c.y;
      let d = Math.hypot(dx, dy);
      if (d >= delta) continue;
      if (d < tiny) { dx = 0.3713; dy = 0.9285; d = Math.hypot(dx, dy); }
      px = c.x + (dx / d) * target; py = c.y + (dy / d) * target;
      changed = true;
    }
    if (!changed) break;
    moved = true;
  }
  return moved ? [px + T[0], py + T[1]] : [x, y];
}

// ---------------------------------------------------------------------------------------------------------------
// Dirichlet domain
// ---------------------------------------------------------------------------------------------------------------

const MERGE = 1e-9;        // vertices closer than this are one vertex
const CLIP_EPS = 1e-12;    // a vertex this close to a bisector counts as on it

function validMetric(group, metric) {
  if (!metric || metric.length !== 3) return false;
  const [q11, q12, q22] = metric;
  if (![q11, q12, q22].every(Number.isFinite)) return false;
  if (!(q11 > 0) || !(q11 * q22 - q12 * q12 > 1e-12 * q11 * q22)) return false;
  const tol = 1e-7 * Math.max(q11, q22);
  for (const r of group.reps) {
    // L^T Q L
    const m11 = r.a * (q11 * r.a + q12 * r.c) + r.c * (q12 * r.a + q22 * r.c);
    const m12 = r.a * (q11 * r.b + q12 * r.d) + r.c * (q12 * r.b + q22 * r.d);
    const m22 = r.b * (q11 * r.b + q12 * r.d) + r.d * (q12 * r.b + q22 * r.d);
    if (Math.abs(m11 - q11) > tol || Math.abs(m12 - q12) > tol || Math.abs(m22 - q22) > tol) return false;
  }
  return true;
}

/** Clip the labelled convex polygon (pts, lab) by n.x <= c; lab[i] labels the edge pts[i] -> pts[i+1]. */
function clipLabeled(P, nx, ny, c, label) {
  const { pts, lab } = P;
  const n = pts.length;
  const s = new Array(n);
  let out = 0;
  for (let i = 0; i < n; i++) { s[i] = nx * pts[i][0] + ny * pts[i][1] - c; if (s[i] > CLIP_EPS) out++; }
  if (out === 0) return;
  if (out === n) { P.pts = []; P.lab = []; return; }
  const np = [], nl = [];
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const pin = s[i] <= CLIP_EPS, qin = s[j] <= CLIP_EPS;
    if (pin && qin) { np.push(pts[i]); nl.push(lab[i]); } else if (pin) {
      np.push(pts[i]);
      if (s[i] >= -CLIP_EPS) nl.push(label);          // leaving exactly at a vertex: the cut starts here
      else {
        nl.push(lab[i]);
        const t = s[i] / (s[i] - s[j]);
        np.push([pts[i][0] + t * (pts[j][0] - pts[i][0]), pts[i][1] + t * (pts[j][1] - pts[i][1])]);
        nl.push(label);
      }
    } else if (qin) {
      if (s[j] >= -CLIP_EPS) continue;                 // entering exactly at a vertex: no new point
      const t = s[i] / (s[i] - s[j]);
      np.push([pts[i][0] + t * (pts[j][0] - pts[i][0]), pts[i][1] + t * (pts[j][1] - pts[i][1])]);
      nl.push(lab[i]);
    }
  }
  P.pts = np; P.lab = nl;
}

/** Drop zero-length edges (their label goes with them). */
function dropShort(P) {
  const { pts, lab } = P;
  const n = pts.length, np = [], nl = [];
  for (let i = 0; i < n; i++) {
    const q = pts[(i + 1) % n];
    if (Math.hypot(q[0] - pts[i][0], q[1] - pts[i][1]) > MERGE) { np.push(pts[i]); nl.push(lab[i]); }
  }
  P.pts = np; P.lab = nl;
}

function dirichlet(group, px, py, Q, R) {
  const els = elementsNear(group, px, py, R, px, py);
  const [q11, q12, q22] = Q;
  const pQp = px * (q11 * px + q12 * py) + py * (q12 * px + q22 * py);
  const nb = [];
  for (const g of els) {
    const qx = g.a * px + g.b * py + g.tx, qy = g.c * px + g.d * py + g.ty;
    const dx = qx - px, dy = qy - py;
    if (dx * dx + dy * dy < 1e-18) continue;                       // the identity (the seed has trivial stabiliser)
    let nx = q11 * dx + q12 * dy, ny = q12 * dx + q22 * dy;
    let c = (qx * (q11 * qx + q12 * qy) + qy * (q12 * qx + q22 * qy) - pQp) / 2;
    const l = Math.hypot(nx, ny);
    nx /= l; ny /= l; c /= l;
    nb.push({ g, nx, ny, c, d: c - (nx * px + ny * py) });        // d = distance from the seed to the bisector
  }
  nb.sort((u, v) => u.d - v.d);
  const B = 4 * R;
  const P = { pts: [[px - B, py - B], [px + B, py - B], [px + B, py + B], [px - B, py + B]], lab: [-1, -1, -1, -1] };
  for (let k = 0; k < nb.length; k++) {
    clipLabeled(P, nb[k].nx, nb[k].ny, nb[k].c, k);
    if (P.pts.length < 3) break;
  }
  dropShort(P);
  return { P, nb };
}

/**
 * The tile of `group` for a seed: its Dirichlet domain, with the gluing of its edges.  See SPEC 5.1 for the fields.
 * Extra fields (not in the SPEC): edges[i].rev, edges[i].len, edges[i].mid (straight coordinates), domain.size
 * (= sqrt(domainArea)), domain.seedActual (the warped seed; domain.seed is the clamped seed in straight coordinates),
 * domain.edgePoint(i, t, out).
 * Always a tile: a closed polygon with at least three edges, every one of them glued (its area is domainArea to
 * 1e-7 while the seed is within some thousand lattice periods of the origin; further out rounding takes over). A seed
 * that is no seed (missing, NaN, infinite, beyond 1e9: see clampSeed) gives the tile of the group's first preset.
 * conePoints lists a rotation centre when it is ON the tile to 1e-9, the tolerance its vertices are merged at.
 */
export function buildDomain(group, { seed, metric, warp } = {}) {
  const s0 = seed || group.presets[0].seed;
  const [px, py] = clampSeed(group, s0[0], s0[1]);
  const Q = validMetric(group, metric) ? [metric[0], metric[1], metric[2]] : [1, 0, 1];
  const W = warp || makeWarp(group, 0);
  const { e1, e2 } = group;
  const diam = Math.max(Math.hypot(e1[0] + e2[0], e1[1] + e2[1]), Math.hypot(e1[0] - e2[0], e1[1] - e2[1]),
    Math.hypot(e1[0], e1[1]), Math.hypot(e2[0], e2[1]));

  let P = null, nb = null, area = 0;
  for (let R = 2.5 * diam, attempt = 0; attempt < 3; attempt++, R *= 2) {
    ({ P, nb } = dirichlet(group, px, py, Q, R));
    area = P.pts.length >= 3 ? polyArea(P.pts) : 0;
    if (P.lab.every((l) => l >= 0) && Math.abs(area - group.domainArea) < 1e-6 * group.domainArea) break;
  }

  // --- pair the edges; an edge without a partner (numerical dust at a degenerate vertex) is collapsed to a point
  let pts = P.pts, gs = P.lab.map((l) => nb[l]);
  let partner = [];
  const bounded = pts.length >= 3 && gs.every(Boolean);        // every side is a bisector, none is the clipping square
  for (let guard = 0; bounded && guard < 8; guard++) {
    const n = pts.length;
    partner = new Array(n).fill(-1);
    for (let i = 0; i < n; i++) {
      if (partner[i] >= 0) continue;
      const gi = inverse(gs[i].g);
      for (let j = i; j < n; j++) {
        if (partner[j] < 0 && isoEquals(gs[j].g, gi, 1e-7)) { partner[i] = j; partner[j] = i; break; }
      }
    }
    const bad = partner.indexOf(-1);
    if (bad < 0) break;
    const a = pts[bad], b = pts[(bad + 1) % n];
    const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    pts = pts.slice(); gs = gs.slice();
    pts[(bad + 1) % n] = mid;
    pts.splice(bad, 1); gs.splice(bad, 1);
  }
  // Never an empty, open or half-glued tile. (It takes a seed so far from the origin that its coordinates no longer
  // resolve the tile, millions of lattice periods out; the plane view keeps the seed in its window.) The tile of the
  // first preset instead.
  if (!bounded || pts.length < 3 || partner.length !== pts.length || partner.includes(-1)) {
    const p0 = group.presets[0].seed, q0 = clampSeed(group, p0[0], p0[1]);
    if (px === q0[0] && py === q0[1]) throw new Error(`buildDomain: no tile for the group ${group.id}`);
    return buildDomain(group, { seed: p0, metric, warp });
  }

  const n = pts.length;
  const poly = pts.map((p) => [p[0], p[1]]);
  const edges = [];
  for (let i = 0; i < n; i++) {
    const g = gs[i].g, D = det(g);
    const a = poly[i], b = poly[(i + 1) % n];
    const isMirror = D < 0 && partner[i] === i;
    edges.push({
      g, kind: isMirror ? 'mirror' : 'cut', partner: partner[i], cls: -1,
      halfTurn: D > 0 && Math.abs(g.a + 1) < 1e-9 && Math.abs(g.b) < 1e-9,
      nx: gs[i].nx, ny: gs[i].ny, c: gs[i].c,
      rev: D > 0, len: Math.hypot(b[0] - a[0], b[1] - a[1]), mid: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2],
    });
  }
  let classes = 0;
  for (let i = 0; i < n; i++) {
    if (edges[i].kind !== 'cut' || edges[i].cls >= 0) continue;
    edges[i].cls = classes; edges[edges[i].partner].cls = classes; classes++;
  }

  const size = Math.sqrt(group.domainArea);
  const tmp = [0, 0];
  const domain = {
    group, seed: [px, py], seedActual: W.fwd(px, py), metric: Q, warp: W, poly, edges, classes, area: polyArea(poly), size,
    contains(x, y, eps = 0) {
      for (let i = 0; i < n; i++) if (edges[i].nx * x + edges[i].ny * y - edges[i].c > eps) return false;
      return true;
    },
    /** Point of edge i at parameter t in [0, 1] (start -> end), in ACTUAL (warped) coordinates. */
    edgePoint(i, t, out = [0, 0]) {
      const a = poly[i], b = poly[(i + 1) % n];
      return W.fwd((1 - t) * a[0] + t * b[0], (1 - t) * a[1] + t * b[1], out);   // exact at t = 0 and t = 1
    },
    outline(maxStep = size / 32) {
      const res = [];
      for (let i = 0; i < n; i++) {
        const a = poly[i], b = poly[(i + 1) % n];
        // an even number of steps (the midpoint is a sample), the same for both partners of a glued pair
        const len = edges[Math.min(i, edges[i].partner)].len;
        const m = Math.max(2, 2 * Math.ceil(len / (2 * maxStep) - 1e-9));
        const out = new Float32Array(2 * (m + 1));
        for (let k = 0; k <= m; k++) {
          const t = k / m;
          W.fwd((1 - t) * a[0] + t * b[0], (1 - t) * a[1] + t * b[1], tmp);
          out[2 * k] = tmp[0]; out[2 * k + 1] = tmp[1];
        }
        res.push({ edge: i, pts: out });
      }
      return res;
    },
    conePoints: [],
  };

  // --- rotation centres on the boundary of the tile (fixed by the warp, so straight = actual coordinates)
  const S = symOf(group);
  if (S.centers.length) {
    const T = latticeShift(group, px, py);
    const seen = new Set();
    for (const c of S.centers) {
      // the centres are cached around the central cell; try the seed's cell and its neighbours
      for (let du = -1; du <= 1; du++) {
        for (let dv = -1; dv <= 1; dv++) {
          const x = c.x + T[0] + du * e1[0] + dv * e2[0], y = c.y + T[1] + du * e1[1] + dv * e2[1];
          // ON the tile to the tolerance its vertices are merged at, not looser: a seed a hair off a symmetric
          // position has rotation centres a hair OUTSIDE the tile (the glued twin of a cone point on a tiny edge
          // elsewhere), and they are not cone points of this tile
          let worst = -Infinity;
          for (let i = 0; i < n; i++) worst = Math.max(worst, edges[i].nx * x + edges[i].ny * y - edges[i].c);
          if (Math.abs(worst) > MERGE) continue;
          const key = Math.round(x * 1e6) + ',' + Math.round(y * 1e6);
          if (seen.has(key)) continue;
          seen.add(key);
          domain.conePoints.push({ x, y, order: c.order, onMirror: c.onMirror });
        }
      }
    }
  }
  return domain;
}


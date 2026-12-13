// klein-prints.js — four prints of the cells, drawn by their corners: Glass, Steps, Collars and Spine.
//
// His ask, typed Sun 13 Dec 2026, 10:40 ("add the following views"), for the Klein disc, where every geodesic is a
// straight chord: the cells as stained glass with a bevel and the dual chords over them; each cell as nested copies
// of its own polygon; bands of distance from a feature crossed by the lines square to them; and the cells' walls
// alone, bold, over quiet cells. (The two prints of the pairs of pants, Bricks and Web, are in klein-tiles.js.)
//
// The other prints of the cells (prints.js) take a cell as its reach along a fixed number of rays and draw a smooth
// curve through them, which rounds every corner by a ray's step. These four are made of straight walls, so they need
// the corners themselves:
//   rimOf(info) -> the cell's rim as nodes: the whole rays, and each corner where the wall of one neighbour gives
//   way to the next one's, found to rounding by asking the cell's builder for its neighbours one at a time
//   (collars-h.js, nearOf; `info.at`, `info.one`). A builder that cannot be asked gives the rays alone.
// A corner stays a corner through the curve every painter draws through a strand's points (smooth.js) because it is
// given three times: itself, and a companion a twentieth of a thousandth away on each wall. The curve's pieces that
// short are not subdivided, and the long piece that arrives at a companion arrives along its wall.
//
// A cell is made smaller TOWARDS ITS FEATURE by the map that keeps walls straight and commutes with the feature's
// own symmetries (insetOf): about a cone point, the Klein disc centred on it scaled by t (tanh r -> t tanh r); about
// a cuff, the disc scaled by t across the cuff's line; about a cusp, the push into the cusp that takes the
// horocycle of height y to that of height sqrt(y^2 + c). On the flat plane and the sphere: r -> t r, and the
// stereographic picture scaled.
//
// What each print returns for a feature is its own entry (the lines) with `under`: the filled layers that lie under
// it, lowest first (layers.js). flatLayers makes one collar of a surface's entries.

import { layered } from './layers.js';

/** How far from a corner its two companions stand, on the surface. */
const COMPANION = 5e-5;
/** A whole ray this near a corner, in rays, is left out: the curve through three points so unevenly spaced overshoots. */
const NEAR = 0.3;
/** A strip of an open cell goes this far under the strip that lies over it (no hairline of another tone between). */
const LAP = 0.004;
/** A line along a ray has a point at every step of this length, so that a chart that bends it has something to bend. */
const RAY_STEP = 0.12;
/** The thin lines of these prints: half the width on the surface, and the width on the screen at most (px). */
const HAIR = { rib: 0.011, wmax: 1.25 };

const most = (rs) => { let t = -Infinity; for (const x of rs) if (x > t) t = x; return Number.isFinite(t) ? t : 0; };

/**
 * The rim of a cell as nodes, in the order of its rays: { n, open, xs, rs, kinds, ws, exact, R }.
 *   xs     where each node is, in rays (no whole number at a corner). A closed cell's run once round; an open cell's
 *          from the ray 0 to the ray n, the first ray of the next turn
 *   rs     how far the cell reaches there
 *   kinds  0 a whole ray, 1 a corner, 2 a corner's companion
 *   ws     which neighbour holds the cell from this node to the next (null where the builder cannot be asked)
 *   R(x)   how far the cell reaches along any ray
 */
export function rimOf(info) {
  const n = info.n, open = !!info.open, m = open ? n + 1 : n;
  const wrap = (x) => { const y = x % n; return y < 0 ? y + n : y; };
  const hook = typeof info.at === 'function' && typeof info.one === 'function';
  if (!hook) {
    const base = info.rs, xs = new Array(m), rs = new Array(m), kinds = new Array(m).fill(0), ws = new Array(m).fill(null);
    for (let k = 0; k < m; k++) { xs[k] = k; rs[k] = base[k % n]; }
    const R = (x) => { const y = wrap(x), k = Math.floor(y), f = y - k; return base[k % n] * (1 - f) + base[(k + 1) % n] * f; };
    return { n, open, xs, rs, kinds, ws, exact: false, R };
  }
  const who = new Array(n + 1), val = new Array(n + 1);
  for (let k = 0; k < n; k++) { const got = info.at(k); val[k] = got[0]; who[k] = got[1]; }
  // (the ray n: a closed cell's first ray again. An open cell's is the next turn's first, held by another copy of
  // the neighbour that holds the ray 0: it is asked for, and trusted when the builder's neighbours reach that far)
  let seam = true;
  if (open) {
    const got = info.at(n);
    if (Math.abs(got[0] - val[0]) <= 1e-7 * (1 + Math.abs(val[0]))) { val[n] = got[0]; who[n] = got[1]; }
    else { val[n] = val[0]; who[n] = who[0]; seam = false; }
  } else { val[n] = val[0]; who[n] = who[0]; }
  const corners = [];
  // (the corner between the walls of wa and wb, somewhere from a to b; a third wall may cut it off, and then there are two)
  const find = (a, b, wa, wb, depth) => {
    let lo = a, hi = b;
    for (let i = 0; i < 50 && hi - lo > 1e-13; i++) {
      const mid = 0.5 * (lo + hi);
      if (info.one(wa, mid) <= info.one(wb, mid)) lo = mid; else hi = mid;
    }
    const x = 0.5 * (lo + hi), got = info.at(x), w = got[1];
    if (w !== wa && w !== wb && depth < 5 && got[0] < Math.min(info.one(wa, x), info.one(wb, x)) - 1e-10) {
      find(a, x, wa, w, depth + 1);
      find(x, b, w, wb, depth + 1);
      return;
    }
    corners.push({ x, r: got[0], a: wa, b: wb });
  };
  for (let k = 0; k < n; k++) {
    if (k === n - 1 && open && !seam) continue;
    const wa = who[k], wb = who[k + 1];
    if (wa === wb) {
      const mid = k + 0.5, got = info.at(mid);
      if (got[1] !== wa && got[0] < info.one(wa, mid) - 1e-10) { find(k, mid, wa, got[1], 1); find(mid, k + 1, got[1], wb, 1); }
      continue;
    }
    find(k, k + 1, wa, wb, 0);
  }
  corners.sort((p, q) => p.x - q.x);
  // (the whole rays that stay: each but those too near a corner. An open cell keeps its two ends whatever)
  const items = [];
  let ci = 0;
  for (let k = 0; k < m; k++) {
    while (ci < corners.length && corners[ci].x < k - NEAR) ci++;
    const near = ci < corners.length && Math.abs(corners[ci].x - k) < NEAR;
    // (a closed cell's first ray is also the one after its last corner)
    const round = !open && k === 0 && corners.length > 0 && n - corners[corners.length - 1].x < NEAR;
    if ((near || round) && !(open && (k === 0 || k === n))) continue;
    items.push({ x: k, r: val[k], kind: 0, w: who[Math.min(k, n)] });
  }
  for (const c of corners) items.push({ x: c.x, r: c.r, kind: 1, w: c.b, c });
  items.sort((p, q) => p.x - q.x || p.kind - q.kind);
  const xs = [], rs = [], kinds = [], ws = [];
  const put = (x, r, kind, w) => { xs.push(x); rs.push(r); kinds.push(kind); ws.push(w); };
  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    if (it.kind === 0) { put(it.x, it.r, 0, it.w); continue; }
    const c = it.c, before = i > 0 ? items[i - 1].x : (open ? 0 : items[items.length - 1].x - n);
    const after = i + 1 < items.length ? items[i + 1].x : (open ? n : items[0].x + n);
    const e = Math.min(0.25, COMPANION / Math.max(1e-12, info.gap(Math.max(c.r, 1e-9))));
    const el = Math.min(e, 0.25 * (c.x - before)), er = Math.min(e, 0.25 * (after - c.x));
    if (el > 1e-12 && !(open && c.x - el < 0)) put(c.x - el, info.one(c.a, c.x - el), 2, c.a);
    put(c.x, c.r, 1, c.b);
    if (er > 1e-12 && !(open && c.x + er > n)) put(c.x + er, info.one(c.b, c.x + er), 2, c.b);
  }
  // (a companion's reach is its wall's, which is the cell's as long as no third wall cuts in that near the corner;
  // where one does, the cell's own reach is less, and is taken)
  for (let i = 0; i < xs.length; i++) if (kinds[i] === 2) { const r = info.at(open ? xs[i] : wrap(xs[i]))[0]; if (r < rs[i]) rs[i] = r; }
  const R = (x) => info.at(open && seam ? Math.min(n, Math.max(0, x)) : wrap(x))[0];
  return { n, open, xs, rs, kinds, ws, exact: true, R };
}

/**
 * A rim's nodes, and those where it crosses each level of `rhos` (a reach), each with its companions:
 * [{ x, r, kind }] in the order of the rays, r the rim's reach there. The curve min(rho, r) has its corners among them.
 */
export function levelNodes(info, rim, rhos) {
  const { xs, rs, kinds, ws, n, open } = rim, m = xs.length, out = [], last = open ? m - 1 : m;
  for (let i = 0; i < m; i++) {
    out.push({ x: xs[i], r: rs[i], kind: kinds[i] });
    if (i >= last) break;
    const j = (i + 1) % m, xa = xs[i], xb = j > i ? xs[j] : xs[j] + n, ra = rs[i], rb = rs[j], w = ws[i];
    if (!(xb - xa > 1e-3)) continue;
    const inside = w !== null && w !== undefined
      ? (x) => info.one(w, x)
      : (x) => ra + ((rb - ra) * (x - xa)) / (xb - xa);
    const found = [];
    for (const rho of rhos) {
      if (!((ra - rho) * (rb - rho) < 0)) continue;
      let lo = xa, hi = xb;
      const up = rb > ra;
      for (let k = 0; k < 44 && hi - lo > 1e-12; k++) {
        const mid = 0.5 * (lo + hi);
        if ((inside(mid) < rho) === up) lo = mid; else hi = mid;
      }
      found.push({ x: 0.5 * (lo + hi), rho });
    }
    found.sort((p, q) => p.x - q.x);
    for (let k = 0; k < found.length; k++) {
      const f = found[k], before = k > 0 ? found[k - 1].x : xa, after = k + 1 < found.length ? found[k + 1].x : xb;
      const e = Math.min(0.25, COMPANION / Math.max(1e-12, info.gap(Math.max(f.rho, 1e-9))));
      const el = Math.min(e, 0.25 * (f.x - before)), er = Math.min(e, 0.25 * (after - f.x));
      if (el > 1e-12) out.push({ x: f.x - el, r: inside(f.x - el), kind: 2 });
      out.push({ x: f.x, r: f.rho, kind: 1 });
      if (er > 1e-12) out.push({ x: f.x + er, r: inside(f.x + er), kind: 2 });
    }
  }
  return out;
}

/**
 * The map that makes a cell smaller towards its feature by t (1: as it is), as reach -> reach. geom: 'H', 'E' or 'S';
 * top: the cell's greatest reach, which a cusp's push is measured by.
 */
export function insetOf(geom, info, t, top) {
  if (!(t < 1)) return (r) => r;
  if (info.kind === 'cusp') {
    // (y = e^-r is the height of the horocycle r in the half plane with the cusp at infinity: y^2 -> y^2 + c keeps
    // every geodesic, a half circle x^2 + y^2 = R^2, a geodesic. c is such that the cell's top goes down by -ln t)
    const c = (1 / (t * t) - 1) * Math.exp(-2 * top);
    return (r) => -0.5 * Math.log(Math.exp(-2 * r) + c);
  }
  if (info.kind === 'band') {
    const d = info.deep || 0, floor = info.floor || 0;
    if (geom === 'H') return (r) => (r <= d ? r : d + Math.atanh(t * Math.tanh(r - d)));
    if (geom === 'S') return (r) => Math.atan(t * Math.tan(Math.max(-1.5, Math.min(1.5, r))));
    return (r) => floor + t * (r - floor);
  }
  if (geom === 'H') return (r) => Math.atanh(t * Math.tanh(r));
  if (geom === 'S') return (r) => 2 * Math.atan(t * Math.tan(Math.min(r, Math.PI - 0.02) / 2));
  return (r) => t * r;
}

/** An open curve's two points beyond its ends, by the turn: what a painter's curve takes its ends' directions from. */
const seamOf = (info, nodes, vals) => {
  const m = nodes.length, n = info.n;
  if (m < 3) return {};
  return { prev: info.pt(nodes[m - 2].x - n, vals[m - 2]), next: info.pt(nodes[1].x + n, vals[1]) };
};

/** A line along the curve `vals` over `nodes`: closed for a closed cell, else from the ray 0 to the ray n. */
function lineOf(info, nodes, vals, h, look, style) {
  const pts = new Array(nodes.length);
  for (let i = 0; i < nodes.length; i++) pts[i] = info.pt(nodes[i].x, vals[i]);
  return Object.assign(pts, info.open
    ? { open: true, look, h, i0: info.i0, ...style, ...seamOf(info, nodes, vals) }
    : { open: false, look, h, ...style });
}

/**
 * What lies under the curve `vals`, filled. A closed cell: the curve itself. An open cell: the strip from the curve
 * `floors` (or the cell's own floor) up to it, a rim and a floor of as many points (chain-gl-geom.js cuts such a strip
 * as a grid, which every chart can bend).
 */
function fillOf(info, nodes, vals, floors, h) {
  const m = nodes.length, pts = new Array(m);
  for (let i = 0; i < m; i++) pts[i] = info.pt(nodes[i].x, vals[i]);
  if (!info.open) return Object.assign(pts, { open: false, look: 'fill', h });
  // (a band's own floor is its line, which the cell on the other side comes to as well: a hair beyond it, as the
  // Pebbles' fill goes, so that no line of the ground shows between the two)
  const seam = seamOf(info, nodes, vals), floor = (info.floor || 0) - (info.kind === 'band' ? LAP : 0);
  for (let i = m - 1; i >= 0; i--) pts.push(info.pt(nodes[i].x, floors ? floors[i] : floor));
  return Object.assign(pts, { open: false, look: 'fill', h, half: m, ...seam });
}

/** A straight line along the ray x, from the reach r0 to the reach r1. */
function rayOf(info, x, r0, r1, style) {
  const steps = Math.max(1, Math.min(24, Math.ceil(Math.abs(r1 - r0) / RAY_STEP))), pts = new Array(steps + 1);
  for (let i = 0; i <= steps; i++) pts[i] = info.pt(x, r0 + ((r1 - r0) * i) / steps);
  return Object.assign(pts, { open: true, look: 'edge', h: Math.abs(r1 - r0) / steps, ...style });
}

const layer = (strands, reach, tone) => Object.assign(strands, { strands: true, reach }, tone);
const entry = (strands, reach, under, more) => Object.assign(strands, { strands: true, reach, under }, more);
const valsOf = (nodes, f) => nodes.map((q) => f(q.r));
const asNodes = (rim) => rim.xs.map((x, i) => ({ x, r: rim.rs[i], kind: rim.kinds[i] }));

/**
 * The cell at each of `ts` (how much of it: 1 the whole cell, then smaller), filled, the first lowest: [strands].
 * A closed cell: nested copies. An open cell: strips, each from just under the next one's top.
 */
function nested(geom, info, nodes, ts, top, h) {
  const curves = ts.map((t) => valsOf(nodes, insetOf(geom, info, t, top)));
  return curves.map((vals, i) => {
    if (!info.open || i === curves.length - 1) return [fillOf(info, nodes, vals, null, h)];
    const floor = info.floor || 0, under = curves[i + 1].map((r) => Math.max(floor, r - LAP));
    return [fillOf(info, nodes, vals, under, h)];
  });
}

/** Glass: how much of a cell its bevel's two steps leave. */
export const GLASS_STEPS = [1, 0.93, 0.86];
const GLASS_TONES = [{ mix: ['dark', 0.46] }, { mix: ['dark', 0.2] }, {}];

/**
 * Glass: the cell in its feature's colour, darker in two steps towards its walls; over it the walls as hairlines, and
 * the dual chords: from the feature straight towards each neighbour whose wall the cell has, as far as that wall's
 * line. A neighbour draws the other half, so the two make the chord that joins the two features; where the surface
 * is bent until four cells meet in a point, one chord goes and another comes: a flip of the dual.
 */
export const glassOf = (geom) => (info) => {
  const rim = rimOf(info), nodes = asNodes(rim), top = most(rim.rs), h = info.gap(Math.max(0.15, top)), reach = info.reach(top);
  const under = nested(geom, info, nodes, GLASS_STEPS, top, h).map((s, i) => layer(s, reach, GLASS_TONES[i]));
  const lines = [lineOf(info, nodes, valsOf(nodes, (r) => r), h, 'edge', HAIR)];
  if (rim.exact) for (const c of chordsOf(info, rim)) lines.push(rayOf(info, c.x, c.from, c.to, HAIR));
  return entry(lines, reach, under);
};

/**
 * The dual chords of a cell whose builder can be asked: [{ x, from, to }], along the ray x. For each neighbour that
 * holds a part of the rim: the ray on which its wall's line comes nearest, which is the ray towards it.
 */
export function chordsOf(info, rim) {
  const n = rim.n, seen = new Set(), out = [];
  for (const w of rim.ws) if (w !== null && w !== undefined && w >= 0) seen.add(w);
  const from = info.kind === 'cone' ? 0 : info.kind === 'cusp' ? Math.max(info.floor === undefined ? -5 : info.floor, -5) : (info.floor || 0);
  for (const w of seen) {
    let best = Infinity, k0 = 0;
    for (let k = 0; k < n; k++) { const r = info.one(w, k); if (r < best) { best = r; k0 = k; } }
    // (the least of a wall's reach between the two rays beside the best one: by the golden section)
    let a = k0 - 1, b = k0 + 1;
    const g = 0.6180339887498949;
    let x1 = b - g * (b - a), x2 = a + g * (b - a), f1 = info.one(w, x1), f2 = info.one(w, x2);
    for (let i = 0; i < 40 && b - a > 1e-9; i++) {
      if (f1 <= f2) { b = x2; x2 = x1; f2 = f1; x1 = b - g * (b - a); f1 = info.one(w, x1); }
      else { a = x1; x1 = x2; f1 = f2; x2 = a + g * (b - a); f2 = info.one(w, x2); }
    }
    let x = 0.5 * (a + b);
    const to = info.one(w, x);
    // (an open cell's turn has each neighbour once: the copy whose ray is within the turn)
    if (info.open) { if (x < 0 || x >= n) continue; } else x = ((x % n) + n) % n;
    if (!(to - from > 1e-6)) continue;
    out.push({ x, from, to, w });
  }
  out.sort((p, q) => p.x - q.x);
  return out;
}

/** Steps: how much of a cell each step leaves, and each step's tone (the lowest first). */
export const STEPS = [1, 0.8, 0.6, 0.4, 0.2];
const STEP_TONES = [{ mix: ['dark', 0.5] }, { mix: ['dark', 0.34] }, { mix: ['dark', 0.18] }, {}, { mix: ['light', 0.22] }];

/** Steps: the cell's own polygon, and smaller copies of it towards the feature, each a step lighter; a hairline round each. */
export const stepsOf = (geom) => (info) => {
  const rim = rimOf(info), nodes = asNodes(rim), top = most(rim.rs), h = info.gap(Math.max(0.15, top)), reach = info.reach(top);
  const under = nested(geom, info, nodes, STEPS, top, h).map((s, i) => layer(s, reach, STEP_TONES[i]));
  const lines = STEPS.map((t) => lineOf(info, nodes, valsOf(nodes, insetOf(geom, info, t, top)), h, 'edge', HAIR));
  return entry(lines, reach, under);
};

/** Spine: the cell's walls alone, bold, in the theme's ink; the cell quiet under them. */
export const SPINE = { rib: 0.02, wmax: 4.4 };
export const spineOf = () => (info) => {
  const rim = rimOf(info), nodes = asNodes(rim), top = most(rim.rs), h = info.gap(Math.max(0.15, top)), reach = info.reach(top);
  const vals = valsOf(nodes, (r) => r);
  const under = [layer([fillOf(info, nodes, vals, null, h)], reach, { mix: ['ground', 0.8] })];
  return entry([lineOf(info, nodes, vals, h, 'plain', SPINE)], reach, under, { ink: 'ink' });
};

/** Collars: how many lines square to the bands a cone point of order p, a cuff and a cusp have (a cuff's and a cusp's: to a turn). */
export const ticksOf = (info) => (info.kind === 'cone' ? (Number.isFinite(info.order) && info.order > 1 ? info.order * Math.max(1, Math.round(8 / info.order)) : 8) : info.kind === 'cusp' ? 6 : 8);
const COLLAR_TONES = [{ mix: ['light', 0.36] }, { mix: ['dark', 0.16] }];

/**
 * Collars: the bands of distance delta, 2 delta, ... from the feature (the Ripples' rings, prints.js), filled in two
 * tones in turn, each as far as the cell reaches; and crossing them the lines square to the bands: the rays from a
 * cone point, the common perpendiculars of a cuff, the lines into a cusp. In the Klein disc the lines of a cuff all
 * point at one place outside the disc, the pole of the cuff's chord. max: how many bands at most; down: how many a
 * cusp has below the horocycle it is measured from.
 */
export const collarsOf = (delta, max, down) => (info) => {
  const rim = rimOf(info), top = most(rim.rs), h = info.gap(Math.max(0.15, top)), reach = info.reach(top);
  const floor = info.kind === 'cone' ? 0 : (info.floor === undefined ? 0 : info.floor);
  const tone = (j) => COLLAR_TONES[((j % 2) + 2) % 2];
  // (the levels j delta the cell reaches beyond, above its floor: the band j lies from the level j to the level j + 1)
  const j0 = info.kind === 'cusp' ? -down : Math.max(1, Math.floor(floor / delta + 1e-9) + 1);
  const j1 = Math.min(j0 + max + (info.kind === 'cusp' ? down : 0) - 1, Math.ceil(top / delta - 1e-9) - 1);
  const under = [];
  const whole = asNodes(rim);
  if (!info.open) {
    // (the whole cell in the tone of its outermost band, then the disc within each level, the smallest last)
    under.push(layer([fillOf(info, whole, valsOf(whole, (r) => r), null, h)], reach, tone(Math.max(j0 - 1, j1))));
    for (let j = j1; j >= j0; j--) {
      const rho = j * delta, nodes = levelNodes(info, rim, [rho]);
      under.push(layer([fillOf(info, nodes, valsOf(nodes, (r) => Math.min(rho, r)), null, info.gap(rho))], info.reach(Math.min(rho, top)), tone(j - 1)));
    }
  } else {
    // (strips, the highest first: each from just under the level below it up to its own level, or the rim)
    const jTop = Math.max(j1 + 1, j0);
    for (let j = jTop; j >= j0; j--) {
      const rho = j === jTop ? Infinity : j * delta, low = j > j0 ? (j - 1) * delta : -Infinity;
      const nodes = levelNodes(info, rim, [rho, low].filter(Number.isFinite));
      const vals = valsOf(nodes, (r) => Math.min(rho, r));
      const floors = j > j0 ? valsOf(nodes, (r) => Math.max(floor, Math.min(low, r) - LAP)) : null;
      under.push(layer([fillOf(info, nodes, vals, floors, h)], reach, tone(j - 1)));
    }
  }
  const lines = [lineOf(info, whole, valsOf(whole, (r) => r), h, 'edge', HAIR)];
  const T = ticksOf(info), n = info.n, from = info.kind === 'cone' ? 0.35 * delta : info.kind === 'cusp' ? Math.max(floor, -down * delta) : floor;
  for (let i = 0; i < T; i++) {
    // (counted as the rim's points are, so that a tick stays where it is on the surface when a turn begins elsewhere)
    let x = (i * n) / T - (info.open ? info.i0 || 0 : 0);
    x = ((x % n) + n) % n;
    const to = rim.R(x);
    if (to - from > 0.02) lines.push(rayOf(info, x, from, to, HAIR));
  }
  return entry(lines, reach, under);
};

/**
 * A print's entries, each with the layers that lie under it, as one collar (layers.js): the features' own entries,
 * then every layer with the feature it belongs to. Painted level by level: every feature's lowest layer first.
 */
export function flatLayers(list) {
  if (!Array.isArray(list) || !list.some((e) => e && e.under)) return list;
  const under = [];
  let levels = 0;
  for (const e of list) if (e && e.under && e.under.length > levels) levels = e.under.length;
  for (let i = 0; i < levels; i++) {
    for (let f = 0; f < list.length; f++) {
      const e = list[f];
      if (e && e.under && e.under[i]) under.push(Object.assign(e.under[i], { of: f }));
    }
  }
  return layered(list, under);
}

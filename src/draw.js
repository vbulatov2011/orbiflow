// draw.js — the Draw print: what a drawing is, and the shapes it is drawn with (draw-view.js draws them).
//
// His note of Sat 12 Dec 2026, 19:51 (REQUESTS.md has it whole): "I want another layer in the patterns view called
// Draw. And when I click on it … it should be like a drawing app. I should be able to select a color and a couple of
// drawing tools, and just draw on the [Orbiflow] directly. It should support both iPad, the phone, and the MacBook."
//
// A stroke is the pointer's way as points of the model (the hyperboloid x² + y² − z² = −1, the plane z = 1, the unit
// sphere), in the frame of the surface's own piece, with half the stroke's width at each point in the model's own
// length. It is kept whole and as it was drawn; the picture shows it in every copy of the piece, so one stroke is a
// stroke of the surface. Its width is set in pixels of the screen where and when it is drawn (DESIGN_PRINCIPLES.md,
// 4), and from then on it belongs to the surface: it grows and shrinks with the picture, as ink would.
//
// What is drawn of a stroke is a band: at every point of its line a point half a width to the left and one to the
// right (offset along the model's own straight lines, so that the band is the chart's picture of a band, thinner
// toward a disc's rim and foreshortened at a globe's limb), with a round dot at its two ends and at every sharp
// corner. The band is cut into chunks, each no longer than a hand's stroke on the screen, so that a copy of the
// piece far from a chunk need not look at it; and every chunk is kept at several finenesses, each good up to a size
// on the screen (pixels to a unit of the model's length), so that a copy drawn small carries few points. Chunks that
// follow one another make a limb, which a copy drawn small lays as one band: a disc of the hyperbolic plane shows a
// thousand copies a few pixels across, and a stroke in one of those is a few points, not a few points a chunk.
//
// Pure: no DOM, no canvas. Geometry kinds: 'H', 'E', 'S' (tc-group.js).

import { toOrigin } from './hyp.js';

/** The tools, in the order of the bar: the width a stroke of each has on the screen where it is drawn (css pixels), and how far it covers. */
export const DRAW_TOOLS = ['pen', 'marker', 'eraser'];
export const DRAW_TOOL = {
  pen: { px: 3.4, alpha: 1 },
  marker: { px: 14, alpha: 0.5 },
  eraser: { px: 26, alpha: 1 },
};
/** The inks, in the order of the bar: each has a colour for the dark page and one for the light page. The first is the page's own ink. */
export const DRAW_INKS = [
  { id: 'ink', name: 'White', nameLight: 'Black', dark: '#f4f4f7', light: '#17171d' },
  { id: 'red', name: 'Red', dark: '#ff5d6c', light: '#d42a3c' },
  { id: 'orange', name: 'Orange', dark: '#ffa53a', light: '#e2700f' },
  { id: 'yellow', name: 'Yellow', dark: '#ffe04a', light: '#c79a00' },
  { id: 'green', name: 'Green', dark: '#4ade9b', light: '#12935c' },
  { id: 'blue', name: 'Blue', dark: '#4cb8ff', light: '#1c6fd6' },
  { id: 'violet', name: 'Violet', dark: '#b794ff', light: '#7a3fe0' },
];
export const DRAW_INK_IDS = DRAW_INKS.map((k) => k.id);
export const isDrawTool = (t) => DRAW_TOOLS.includes(t);
export const isDrawInk = (k) => DRAW_INK_IDS.includes(k);
/** The colour of an ink on the dark or the light page, as css. */
export const inkCss = (id, dark = true) => { const k = DRAW_INKS.find((x) => x.id === id) || DRAW_INKS[0]; return dark ? k.dark : k.light; };

// ---------------------------------------------------------------------------------------------------------------
// The three geometries.

/** The point p put back on the model (after sums of points, which leave it). */
export function fixOn(kind, p) {
  if (kind === 'H') return [p[0], p[1], Math.sqrt(1 + p[0] * p[0] + p[1] * p[1])];
  if (kind === 'S') { const l = Math.hypot(p[0], p[1], p[2]) || 1; return [p[0] / l, p[1] / l, p[2] / l]; }
  return [p[0], p[1], 1];
}
/** How far apart two points of the model are, in its own length. */
export function distOn(kind, a, b) {
  const dx = a[0] - b[0], dy = a[1] - b[1], dz = a[2] - b[2];
  if (kind === 'H') { const m = dx * dx + dy * dy - dz * dz; return 2 * Math.asinh(Math.sqrt(m > 0 ? m : 0) / 2); }
  if (kind === 'S') return 2 * Math.asin(Math.min(1, Math.sqrt(dx * dx + dy * dy + dz * dz) / 2));
  return Math.hypot(dx, dy);
}
/** The direction at p in which q lies, a unit vector along the model at p, into out. false where q is p. */
function toward(kind, p, q, out) {
  let x, y, z, n;
  if (kind === 'H') {
    const k = p[0] * q[0] + p[1] * q[1] - p[2] * q[2];
    x = q[0] + k * p[0]; y = q[1] + k * p[1]; z = q[2] + k * p[2]; n = x * x + y * y - z * z;
  } else if (kind === 'S') {
    const k = p[0] * q[0] + p[1] * q[1] + p[2] * q[2];
    x = q[0] - k * p[0]; y = q[1] - k * p[1]; z = q[2] - k * p[2]; n = x * x + y * y + z * z;
  } else { x = q[0] - p[0]; y = q[1] - p[1]; z = 0; n = x * x + y * y; }
  if (!(n > 1e-26)) return false;
  const l = 1 / Math.sqrt(n);
  out[0] = x * l; out[1] = y * l; out[2] = z * l;
  return true;
}
/** The direction at p a quarter turn to the left of the direction t, into out. */
function leftOf(kind, p, t, out) {
  if (kind === 'E') { const a = t[0]; out[0] = -t[1]; out[1] = a; out[2] = 0; return; }
  const cx = p[1] * t[2] - p[2] * t[1], cy = p[2] * t[0] - p[0] * t[2], cz = p[0] * t[1] - p[1] * t[0];
  out[0] = cx; out[1] = cy; out[2] = kind === 'H' ? -cz : cz;
}
/** The point as far as d from p in the direction v, into out at o. */
function shoot(kind, p, v, d, out, o) {
  if (kind === 'E') { out[o] = p[0] + d * v[0]; out[o + 1] = p[1] + d * v[1]; out[o + 2] = 1; return; }
  const c = kind === 'H' ? Math.cosh(d) : Math.cos(d), s = kind === 'H' ? Math.sinh(d) : Math.sin(d);
  out[o] = c * p[0] + s * v[0]; out[o + 1] = c * p[1] + s * v[1]; out[o + 2] = c * p[2] + s * v[2];
}
/** The motion of the model that carries the point c to the model's own middle (the hyperboloid's (0,0,1), the sphere's pole, the plane's origin). */
export function homing(kind, c) {
  if (kind === 'H') return toOrigin(c);
  if (kind === 'E') return [1, 0, -c[0], 0, 1, -c[1], 0, 0, 1];
  // (the sphere: the turn about the axis across c and the pole that carries c to the pole)
  const s = Math.hypot(c[0], c[1]);
  if (!(s > 1e-12)) return c[2] > 0 ? [1, 0, 0, 0, 1, 0, 0, 0, 1] : [1, 0, 0, 0, -1, 0, 0, 0, -1];
  const ux = c[0] / s, uy = c[1] / s, z = c[2];
  // rows: the direction toward c turned onto the pole's meridian, the one across it kept, the pole
  return [z * ux * ux + uy * uy, (z - 1) * ux * uy, -s * ux, (z - 1) * ux * uy, z * uy * uy + ux * ux, -s * uy, c[0], c[1], c[2]];
}
/** A point near the model's middle as two flat numbers that keep small lengths (for judging how far a point is off a line). */
function flatOf(kind, x, y, z, out, o) {
  if (kind === 'S') { const k = 2 / (1 + Math.max(-0.999, z)); out[o] = x * k; out[o + 1] = y * k; } else { out[o] = x; out[o + 1] = y; }
}

// ---------------------------------------------------------------------------------------------------------------
// A stroke.

const MOST_POINTS = 6000;      // of one stroke, after smoothing
/** How long a chunk of a stroke is at most, in pixels of the screen it was drawn on; and in the model's length where that is curved. */
export const CHUNK_PX = 170, CHUNK_MOST = 0.55;
/** The finenesses of a chunk: the k-th is good up to FINEST × the size the stroke was drawn at, halved k times. */
export const DRAW_LODS = 11, FINEST = 8;
const TOL_PX = 0.35;           // a point is left out where the line without it is within this of the line with it
const SEG_PX = 34;             // no piece of a line is longer than this on the screen (a chart bends what is straight)
const SHARP = 0.62;            // a turn sharper than this (radians) is a corner: the band is cut there and a dot laid on it
const DOT_LEAST = 1;           // ink thinner than twice this (pixels) has no round ends and no dots at its corners: nothing of them would show
/** How far a limb reaches from its middle at most: in the model's length where that is curved, and in pixels of the screen it was drawn on. */
export const LIMB_MOST = 0.9, LIMB_PX = 420;

/** The size (pixels to a unit) the k-th fineness is good up to, for a stroke drawn at the size s0. */
export const lodScale = (s0, k) => (FINEST * s0) / 2 ** k;
/** The fineness to draw with at the size s (pixels to a unit): the coarsest that is good there. */
export function lodFor(s0, s) {
  if (!(s > 0) || !(s0 > 0)) return DRAW_LODS - 1;
  const k = Math.floor(Math.log2((FINEST * s0) / s) + 1e-9);
  return k < 0 ? 0 : k >= DRAW_LODS ? DRAW_LODS - 1 : k;
}

/**
 * A stroke from the pointer's way.
 *   kind   the geometry
 *   tool   'pen' | 'marker' | 'eraser'
 *   ink    an ink's id (an eraser has none)
 *   pts    [[x, y, z], …] the pointer's places as points of the model, in the piece's frame
 *   hw     half the stroke's width at each (the model's length), or one number for all
 *   s0     the size of the picture where it was drawn: css pixels to a unit of the model's length
 *   raw    true: the points are a stroke's own (read back from a store), and are not smoothed again
 * Gives { kind, tool, ink, s0, n, P (Float64Array, 3 a point), W (Float32Array), chunks: null (made when first drawn) },
 * or null where there is no point.
 */
export function makeStroke({ kind, tool = 'pen', ink = 'ink', pts, hw, s0, raw = false }) {
  if (!pts || !pts.length || !(s0 > 0)) return null;
  const w = (i) => (typeof hw === 'number' ? hw : hw[Math.min(i, hw.length - 1)]);
  // (places the pointer stood on twice are one place)
  const least = 0.05 / s0, clean = [], cw = [];
  for (let i = 0; i < pts.length; i++) {
    const p = fixOn(kind, pts[i]);
    if (!Number.isFinite(p[0]) || !Number.isFinite(p[1]) || !Number.isFinite(p[2]) || !(w(i) > 0)) continue;
    if (clean.length && distOn(kind, clean[clean.length - 1], p) < least) { cw[cw.length - 1] = Math.max(cw[cw.length - 1], w(i)); continue; }
    clean.push(p); cw.push(w(i));
  }
  if (!clean.length) return null;
  let line = clean, wide = cw;
  if (!raw && clean.length > 2) ({ line, wide } = smoothed(kind, clean, cw, s0));
  const n = Math.min(line.length, MOST_POINTS), P = new Float64Array(3 * n), W = new Float32Array(n);
  for (let i = 0; i < n; i++) { P[3 * i] = line[i][0]; P[3 * i + 1] = line[i][1]; P[3 * i + 2] = line[i][2]; W[i] = wide[i]; }
  return { kind, tool: isDrawTool(tool) ? tool : 'pen', ink: isDrawInk(ink) ? ink : 'ink', s0, n, P, W, chunks: null, limbs: null };
}

/**
 * The pointer's way made smooth: each place drawn a little toward the middle of its two neighbours (a hand's tremble,
 * and the steps of a mouse), then a curve through the places with no corner (Catmull and Rom's), cut into pieces a
 * pixel or two long where it was drawn. The ends stay where the pointer came down and was lifted.
 *
 * A tremble is a pixel or two between places that stand close. Places far apart are a fast hand's way itself: they
 * are left where they are (a quick zigzag whose every corner is one place would be drawn flat), and the curve goes
 * through them.
 */
const SMOOTH_NEAR = 4, SMOOTH_FAR = 14;   // (pixels between a place and its neighbours: all of the smoothing up to the first, none from the second)
function smoothed(kind, pts, hw, s0) {
  const n = pts.length, q = new Array(n);
  q[0] = pts[0]; q[n - 1] = pts[n - 1];
  for (let i = 1; i < n - 1; i++) {
    const a = pts[i - 1], b = pts[i], c = pts[i + 1];
    const d = 0.5 * (distOn(kind, a, b) + distOn(kind, b, c)) * s0;
    const k = d <= SMOOTH_NEAR ? 0.25 : d >= SMOOTH_FAR ? 0 : (0.25 * (SMOOTH_FAR - d)) / (SMOOTH_FAR - SMOOTH_NEAR);
    q[i] = k > 0 ? fixOn(kind, [b[0] + k * (a[0] + c[0] - 2 * b[0]), b[1] + k * (a[1] + c[1] - 2 * b[1]), b[2] + k * (a[2] + c[2] - 2 * b[2])]) : b;
  }
  const line = [q[0]], wide = [hw[0]];
  for (let i = 0; i + 1 < n; i++) {
    const p0 = q[i ? i - 1 : 0], p1 = q[i], p2 = q[i + 1], p3 = q[i + 2 < n ? i + 2 : n - 1];
    const parts = Math.max(1, Math.min(8, Math.ceil((distOn(kind, p1, p2) * s0) / 2)));
    for (let j = 1; j <= parts; j++) {
      if (j === parts) { line.push(p2); wide.push(hw[i + 1]); continue; }
      const t = j / parts, t2 = t * t, t3 = t2 * t;
      const c0 = -0.5 * t3 + t2 - 0.5 * t, c1 = 1.5 * t3 - 2.5 * t2 + 1, c2 = -1.5 * t3 + 2 * t2 + 0.5 * t, c3 = 0.5 * t3 - 0.5 * t2;
      line.push(fixOn(kind, [c0 * p0[0] + c1 * p1[0] + c2 * p2[0] + c3 * p3[0], c0 * p0[1] + c1 * p1[1] + c2 * p2[1] + c3 * p3[1], c0 * p0[2] + c1 * p1[2] + c2 * p2[2] + c3 * p3[2]]));
      wide.push(hw[i] + t * (hw[i + 1] - hw[i]));
    }
    if (line.length >= MOST_POINTS) break;
  }
  return { line, wide };
}

/**
 * A stroke's chunks: [{ a, b (its first and last point; a chunk begins on the point the one before ended on), c (a
 * point of the model in its middle), r (how far from c it reaches, its width with it), hw (the widest half width in
 * it), lods: [] }]. Made once, the first time the stroke is drawn.
 */
export function chunksOf(stroke) {
  if (stroke.chunks) return stroke.chunks;
  const { kind, P, n, s0 } = stroke, most = kind === 'E' ? CHUNK_PX / s0 : Math.min(CHUNK_PX / s0, CHUNK_MOST);
  const at = (i) => [P[3 * i], P[3 * i + 1], P[3 * i + 2]];
  const chunks = [];
  let a = 0;
  while (a < n) {
    let b = a, len = 0;
    while (b + 1 < n) { const d = distOn(kind, at(b), at(b + 1)); if (b > a && len + d > most) break; len += d; b++; }
    chunks.push(nodeOf(stroke, a, b));
    if (b + 1 >= n) break;
    a = b;
  }
  stroke.chunks = chunks;
  return chunks;
}

/** The points a…b of a stroke as a piece of it: its middle (the point half-way along), its reach from there, its widest half width. */
function nodeOf(stroke, a, b) {
  const { kind, P, W } = stroke;
  const at = (i) => [P[3 * i], P[3 * i + 1], P[3 * i + 2]];
  let len = 0;
  for (let i = a; i < b; i++) len += distOn(kind, at(i), at(i + 1));
  let m = a, run = 0;
  for (let i = a; i < b; i++) { const d = distOn(kind, at(i), at(i + 1)); if (run + d > len / 2) { m = run + d / 2 > len / 2 ? i : i + 1; break; } run += d; m = i + 1; }
  const c = at(m);
  let r = 0, hw = 0;
  for (let i = a; i <= b; i++) { r = Math.max(r, distOn(kind, c, at(i)) + W[i]); hw = Math.max(hw, W[i]); }
  return { a, b, c, r, hw, lods: new Array(DRAW_LODS).fill(null) };
}

/**
 * A stroke's limbs: [{ a, b, c, r, hw, lods (as a chunk has them: chunkLod draws a limb as it draws a chunk), chunks:
 * the chunks it is made of }]. A limb reaches no farther than LIMB_MOST from its middle, so that a copy of the piece
 * which shows a part of it stands near it.
 */
export function limbsOf(stroke) {
  if (stroke.limbs) return stroke.limbs;
  const chunks = chunksOf(stroke), { kind, s0 } = stroke, most = kind === 'E' ? LIMB_PX / s0 : Math.min(LIMB_PX / s0, LIMB_MOST);
  const limbs = [];
  for (let i = 0; i < chunks.length;) {
    let j = i, node = chunks.length === 1 ? null : nodeOf(stroke, chunks[i].a, chunks[i].b);
    while (j + 1 < chunks.length) {
      const next = nodeOf(stroke, chunks[i].a, chunks[j + 1].b);
      if (next.r > most) break;
      node = next; j++;
    }
    // (a limb of one chunk is that chunk)
    if (j === i) node = chunks[i];
    node.chunks = chunks.slice(i, j + 1);
    limbs.push(node);
    i = j + 1;
  }
  stroke.limbs = limbs;
  return limbs;
}

/** Of the points a…b of a stroke, those the k-th fineness keeps (their numbers, a and b among them). */
function keptOf(stroke, a, b, k, c) {
  const { kind, P, s0 } = stroke, s = lodScale(s0, k), n = b - a + 1;
  if (n <= 2) return n === 2 ? [a, b] : [a];
  const tol = TOL_PX / s, seg = kind === 'E' ? SEG_PX / s : Math.min(SEG_PX / s, Math.sqrt((8 * TOL_PX) / s));
  // (the chunk as flat numbers, about its own middle)
  const H = homing(kind, c), f = new Float64Array(2 * n);
  for (let i = 0; i < n; i++) {
    const x = P[3 * (a + i)], y = P[3 * (a + i) + 1], z = P[3 * (a + i) + 2];
    flatOf(kind, H[0] * x + H[1] * y + H[2] * z, H[3] * x + H[4] * y + H[5] * z, H[6] * x + H[7] * y + H[8] * z, f, 2 * i);
  }
  const keep = new Uint8Array(n);
  keep[0] = keep[n - 1] = 1;
  // (Douglas and Peucker's rule, with a list of stretches still to look at in place of calls within calls)
  const todo = [0, n - 1];
  while (todo.length) {
    const j = todo.pop(), i = todo.pop();
    if (j - i < 2) continue;
    const ax = f[2 * i], ay = f[2 * i + 1], bx = f[2 * j] - ax, by = f[2 * j + 1] - ay, l2 = bx * bx + by * by;
    let far = -1, most = tol * tol;
    for (let m = i + 1; m < j; m++) {
      const px = f[2 * m] - ax, py = f[2 * m + 1] - ay;
      let t = l2 > 0 ? (px * bx + py * by) / l2 : 0;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const ex = px - t * bx, ey = py - t * by, d2 = ex * ex + ey * ey;
      if (d2 > most) { most = d2; far = m; }
    }
    if (far >= 0) { keep[far] = 1; todo.push(i, far, far, j); }
  }
  // (and no piece longer than a chart lets a straight piece be)
  const out = [a];
  let last = 0;
  for (let i = 1; i < n; i++) {
    if (!keep[i]) {
      const j = i + 1, dx = f[2 * j] - f[2 * last], dy = f[2 * j + 1] - f[2 * last + 1];
      if (dx * dx + dy * dy <= seg * seg) continue;
    }
    out.push(a + i); last = i;
  }
  return out;
}

/**
 * A chunk at the k-th fineness, as the points of its band: { V (Float64Array, 3 a point), runs (Int32Array: for each
 * stretch of the band its first point in V and how many places it has; a place is a point to the left and one to the
 * right, in that order), dots (Int32Array: for each dot its first point in V and how many it has round it), nv }.
 */
export function chunkLod(stroke, chunk, k) {
  if (chunk.lods[k]) return chunk.lods[k];
  const { kind, P, W, s0 } = stroke, ids = keptOf(stroke, chunk.a, chunk.b, k, chunk.c), n = ids.length;
  const s = lodScale(s0, k);
  const pt = (i) => { const j = 3 * ids[i]; return [P[j], P[j + 1], P[j + 2]]; };
  // (how many points a dot has round it: so many that its sides are within a fifth of a pixel of its circle at the size it is good to)
  const round = (hw) => { const r = hw * s; return Math.max(5, Math.min(28, Math.ceil(Math.PI / Math.acos(Math.max(0.5, 1 - 0.2 / Math.max(0.2, r)))))); };
  const V = [], runs = [], dots = [];
  const tin = [0, 0, 0], tout = [0, 0, 0], nrm = [0, 0, 0], mid = [0, 0, 0], v3 = [0, 0, 0, 0, 0, 0];
  // (a dot that is all there is of a stroke, a tap, is laid however small: with four points where a round one would not show)
  const dot = (p, hw, lone = false) => {
    if (!lone && hw * s < DOT_LEAST) return;
    const m = hw * s < DOT_LEAST ? 4 : round(hw), start = V.length / 3;
    // (any direction along the model at p, and the one a quarter turn from it)
    const far = kind === 'E' ? [p[0] + 1, p[1], 1] : kind === 'S' ? (Math.abs(p[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0]) : fixOn('H', [p[0] + 1, p[1] + 0.37, 0]);
    if (!toward(kind, p, far, tin)) return;
    leftOf(kind, p, tin, nrm);
    for (let i = 0; i < m; i++) {
      const a = (2 * Math.PI * i) / m, ca = Math.cos(a), sa = Math.sin(a);
      mid[0] = ca * tin[0] + sa * nrm[0]; mid[1] = ca * tin[1] + sa * nrm[1]; mid[2] = ca * tin[2] + sa * nrm[2];
      shoot(kind, p, mid, hw, v3, 0);
      V.push(v3[0], v3[1], v3[2]);
    }
    dots.push(start, m);
  };
  const place = (p, t, d) => {
    leftOf(kind, p, t, nrm);
    shoot(kind, p, nrm, d, v3, 0);
    shoot(kind, p, nrm, -d, v3, 3);
    V.push(v3[0], v3[1], v3[2], v3[3], v3[4], v3[5]);
  };
  if (n === 1) dot(pt(0), W[ids[0]], true);
  else {
    dot(pt(0), W[ids[0]]);
    // (a stretch of band begins at the first place put into it: a dot's points may have gone in since the one before ended)
    let start = 0, count = 0;
    const put = (p, t, d) => { if (!count) start = V.length / 3; place(p, t, d); count++; };
    const endRun = () => { if (count >= 2) runs.push(start, count); count = 0; };
    for (let i = 0; i < n; i++) {
      const p = pt(i), hw = W[ids[i]];
      const hasIn = i > 0 && toward(kind, p, pt(i - 1), tin), hasOut = i + 1 < n && toward(kind, p, pt(i + 1), tout);
      if (hasIn) { tin[0] = -tin[0]; tin[1] = -tin[1]; tin[2] = -tin[2]; }
      if (hasIn && hasOut) {
        const dotp = kind === 'H' ? tin[0] * tout[0] + tin[1] * tout[1] - tin[2] * tout[2] : tin[0] * tout[0] + tin[1] * tout[1] + tin[2] * tout[2];
        const turn = Math.acos(Math.max(-1, Math.min(1, dotp)));
        if (turn > SHARP) {
          // (a corner: the band ends square on the way in and begins square on the way out, and a dot covers the gap)
          put(p, tin, hw); endRun();
          dot(p, hw);
          put(p, tout, hw);
        } else {
          mid[0] = tin[0] + tout[0]; mid[1] = tin[1] + tout[1]; mid[2] = tin[2] + tout[2];
          const l = Math.sqrt(kind === 'H' ? mid[0] * mid[0] + mid[1] * mid[1] - mid[2] * mid[2] : mid[0] * mid[0] + mid[1] * mid[1] + mid[2] * mid[2]) || 1;
          mid[0] /= l; mid[1] /= l; mid[2] /= l;
          put(p, mid, hw / Math.cos(turn / 2));
        }
      } else if (hasOut) put(p, tout, hw);
      else if (hasIn) put(p, tin, hw);
    }
    endRun();
    dot(pt(n - 1), W[ids[n - 1]]);
  }
  const lod = { V: Float64Array.from(V), runs: Int32Array.from(runs), dots: Int32Array.from(dots), nv: V.length / 3, n };
  chunk.lods[k] = lod;
  return lod;
}

// ---------------------------------------------------------------------------------------------------------------
// A drawing: the strokes of one surface, in the order they were made, and what can be taken back.

const round = (x, digits) => +x.toPrecision(digits);
export const DRAW_STORE_VERSION = 1;
export const DRAW_MOST_STROKES = 1500;

/**
 * { kind, strokes, add(stroke), undo(), redo(), clear(), canUndo(), canRedo(), isEmpty(), stamp (a count of its
 * changes), encode(), reach(q) }. `clear` can be taken back like a stroke.
 */
export function createDrawing(kind) {
  const D = { kind, strokes: [], stamp: 0 };
  let done = [], undone = [];                             // what was done, newest last: { add: stroke } | { clear: [strokes] }
  const changed = () => { D.stamp++; };
  D.add = (stroke) => {
    if (!stroke || stroke.kind !== kind) return false;
    D.strokes.push(stroke); done.push({ add: stroke }); undone = [];
    if (D.strokes.length > DRAW_MOST_STROKES) D.strokes.splice(0, D.strokes.length - DRAW_MOST_STROKES);
    changed();
    return true;
  };
  D.clear = () => {
    if (!D.strokes.length) return false;
    done.push({ clear: D.strokes }); D.strokes = []; undone = [];
    changed();
    return true;
  };
  D.undo = () => {
    const op = done.pop();
    if (!op) return false;
    if (op.add) { const i = D.strokes.lastIndexOf(op.add); if (i >= 0) D.strokes.splice(i, 1); } else D.strokes = op.clear;
    undone.push(op); changed();
    return true;
  };
  D.redo = () => {
    const op = undone.pop();
    if (!op) return false;
    if (op.add) D.strokes.push(op.add); else { op.clear = D.strokes; D.strokes = []; }
    done.push(op); changed();
    return true;
  };
  D.canUndo = () => done.length > 0;
  D.canRedo = () => undone.length > 0;
  D.isEmpty = () => D.strokes.length === 0;
  /** What a store keeps of it: the strokes' own points, rounded to what a screen can show. */
  D.encode = () => ({
    v: DRAW_STORE_VERSION, kind,
    strokes: D.strokes.map((s) => {
      const p = [];
      for (let i = 0; i < s.n; i++) { p.push(round(s.P[3 * i], 8), round(s.P[3 * i + 1], 8)); if (kind === 'S') p.push(round(s.P[3 * i + 2], 8)); }
      let even = true;
      for (let i = 1; i < s.n && even; i++) even = Math.abs(s.W[i] - s.W[0]) <= 1e-6 * s.W[0];
      return { t: s.tool, i: s.ink, s: round(s.s0, 6), w: even ? round(s.W[0], 6) : Array.from(s.W, (x) => round(x, 5)), p };
    }),
  });
  /** How far the drawing reaches from the point q of the model, its widths with it; 0 where it is empty. */
  D.reach = (q) => {
    let r = 0;
    for (const s of D.strokes) for (const ch of chunksOf(s)) r = Math.max(r, distOn(kind, q, ch.c) + ch.r);
    return r;
  };
  /** The strokes of a store (what `encode` gave), in place of what is here; nothing can be taken back afterwards. */
  D.load = (data) => {
    D.strokes = decodeStrokes(kind, data); done = []; undone = [];
    changed();
    return D.strokes.length;
  };
  return D;
}

/** The strokes a store holds for a surface of this geometry, or [] where it holds none that can be read. */
export function decodeStrokes(kind, data) {
  if (!data || data.v !== DRAW_STORE_VERSION || data.kind !== kind || !Array.isArray(data.strokes)) return [];
  const per = kind === 'S' ? 3 : 2, out = [];
  for (const s of data.strokes.slice(-DRAW_MOST_STROKES)) {
    if (!s || !Array.isArray(s.p) || s.p.length < per || s.p.length % per) continue;
    const pts = [];
    for (let i = 0; i + per <= s.p.length; i += per) pts.push(kind === 'S' ? [s.p[i], s.p[i + 1], s.p[i + 2]] : [s.p[i], s.p[i + 1], 1]);
    const stroke = makeStroke({ kind, tool: s.t, ink: s.i, pts, hw: Array.isArray(s.w) ? s.w : Number(s.w), s0: Number(s.s), raw: true });
    if (stroke) out.push(stroke);
  }
  return out;
}

/**
 * The strokes as they are painted: runs of strokes that one fill can take ([{ tool, ink, strokes: [...] }], oldest
 * first). Strokes of one pen and one ink that follow one another are one fill, since ink over the same ink is that
 * ink; a marker's stroke is a fill of its own, since it shows through and two of them are darker where they cross;
 * an eraser's strokes that follow one another are one fill.
 */
export function paintGroups(strokes) {
  const groups = [];
  for (const s of strokes) {
    const last = groups[groups.length - 1];
    if (last && s.tool !== 'marker' && last.tool === s.tool && (s.tool === 'eraser' || last.ink === s.ink)) last.strokes.push(s);
    else groups.push({ tool: s.tool, ink: s.ink, strokes: [s] });
  }
  return groups;
}

/**
 * Of the images of the point x under a group's walls ([{ g }], the symmetries across the walls of its piece), the one
 * nearest to the point `near`, found by stepping across walls while a step brings it nearer: where the picture's own
 * frame has been stood on another copy between two of the pointer's places, the stroke goes on in the copy it began in.
 */
export function nearestImage(kind, walls, x, near, most = 48) {
  let best = x, d = distOn(kind, x, near);
  for (let step = 0; step < most; step++) {
    let got = null, gd = d - 1e-9;
    for (const wl of walls) {
      const g = wl.g, y = fixOn(kind, [g[0] * best[0] + g[1] * best[1] + g[2] * best[2], g[3] * best[0] + g[4] * best[1] + g[5] * best[2], g[6] * best[0] + g[7] * best[1] + g[8] * best[2]]);
      const dy = distOn(kind, y, near);
      if (dy < gd) { gd = dy; got = y; }
    }
    if (!got) break;
    best = got; d = gd;
  }
  return best;
}

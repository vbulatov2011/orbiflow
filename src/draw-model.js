// draw-model.js — what he has drawn on a surface: the strokes and the moving things, kept in the surface's own piece.
//
// His words (Sat 12 Dec 2026, 19:51): "I want another layer in the patterns view called Draw … It should be like a
// drawing app. I should be able to select a color and a couple of drawing tools, and just draw on the [Orbiflow]
// directly." And typed that night: "in addition to drawing, implement an animation functionality … spinning wheels,
// or also maybe cannons which shoot balls in some directions."
//
// A drawing is a list of things in the order they were made:
//   a stroke   { type: 'stroke', ink, w (its width, a length of the surface), a (how opaque), parts: [{ h, hv, pts }],
//                beads (0, or how many beads run along it), speed (runs a period) }
//   a wheel    { type: 'wheel', ink, w, q, dir, h, hv, r, n (spokes), speed (turns a period), phase }
//   a cannon   { type: 'cannon', ink, w, q, dir, h, hv, r (a ball's size), n (balls a period), speed (a ball's way in
//                a period), life (periods a ball lasts), phase, closed (null, or what Solve found) }
//   a pulse    { type: 'pulse', ink, w, q, dir, h, hv, n (rings a period), speed (a ring's growth in a period), life }
// Every point is a point of the surface's own piece, and h is the symmetry that carries it to where it was drawn (hv:
// that symmetry's value under "Time + Color", worked out anew when the assignment changes). So the copy he drew in
// shows the thing in the colour he chose and at the time he sees, and every other copy shows what the assignment
// makes of it there.
//
// An ink is 'c0' … 'c7', a colour of the assignment, which a copy of another value shows as the colour the
// assignment carries it to; or '#rrggbb', which every copy shows alike.
// Pure: no DOM, no WebGL.

import { apply3 } from './tc-group.js';
import { fixPoint, fixDir, someDir, dist, step, turned, foldLine, runLength, distToStretch, toward } from './draw-geom.js';

export const DRAW_VERSION = 1;
export const DRAW_UNDO_MOST = 200;
export const DRAW_TYPES = Object.freeze(['stroke', 'wheel', 'cannon', 'pulse']);
const I3 = [1, 0, 0, 0, 1, 0, 0, 0, 1];

let serial = 0;
const nextId = () => 'd' + (++serial).toString(36) + Math.floor(Math.random() * 1296).toString(36);

/** An empty drawing: { items, rev (counts every change), past, future (for undo and redo) }. */
export function createDrawing() {
  return { items: [], rev: 0, past: [], future: [] };
}

function commit(dr, items) {
  dr.past.push(dr.items);
  if (dr.past.length > DRAW_UNDO_MOST) dr.past.shift();
  dr.future = [];
  dr.items = items;
  dr.rev++;
}
/** One step back, or forward again: true if something changed. */
export function undo(dr) { if (!dr.past.length) return false; dr.future.push(dr.items); dr.items = dr.past.pop(); dr.rev++; return true; }
export function redo(dr) { if (!dr.future.length) return false; dr.past.push(dr.items); dr.items = dr.future.pop(); dr.rev++; return true; }
export const canUndo = (dr) => dr.past.length > 0;
export const canRedo = (dr) => dr.future.length > 0;
/** Everything away (one step of undo brings it back). */
export function clearDrawing(dr) { if (!dr.items.length) return false; commit(dr, []); return true; }

/**
 * A line of points thinned: the points a stroke keeps, such that no point left out stood farther than `tol` from
 * the stroke that is kept (the way Ramer, Douglas and Peucker thin a line). pts: [x, y, z, …].
 */
export function thinLine(kind, pts, tol) {
  const n = Math.floor(pts.length / 3);
  if (n <= 2 || !(tol > 0)) return Array.from(pts);
  const at = (i) => [pts[3 * i], pts[3 * i + 1], pts[3 * i + 2]];
  const keep = new Uint8Array(n);
  keep[0] = keep[n - 1] = 1;
  const stack = [[0, n - 1]];
  while (stack.length) {
    const [a, b] = stack.pop();
    if (b - a < 2) continue;
    const A = at(a), B = at(b);
    let far = 0, fi = -1;
    for (let i = a + 1; i < b; i++) { const d = distToStretch(kind, at(i), A, B); if (d > far) { far = d; fi = i; } }
    if (far > tol && fi > 0) { keep[fi] = 1; stack.push([a, fi], [fi, b]); }
  }
  const out = [];
  for (let i = 0; i < n; i++) if (keep[i]) out.push(pts[3 * i], pts[3 * i + 1], pts[3 * i + 2]);
  return out;
}

const cleanInk = (ink) => (typeof ink === 'string' && (/^c[0-7]$/.test(ink) || /^#[0-9a-f]{6}$/i.test(ink)) ? ink.toLowerCase() : 'c0');
const num = (x, d, lo, hi) => { const v = Number(x); return Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : d; };

/**
 * A stroke through the points `pts` ([x, y, z, …], anywhere on the surface, in the piece's frame), folded into the
 * piece. `set`, `locate`: the piece and how a point's copy is found (draw-geom.js, foldLine). style: { ink, w, a,
 * beads, speed }. Gives the stroke, or null where there is nothing to keep.
 */
export function makeStroke(set, locate, pts, style = {}) {
  if (!pts || pts.length < 3) return null;
  const parts = foldLine(set, locate, pts.length === 3 ? [...pts, ...pts] : pts);
  if (!parts.length) return null;
  return {
    id: nextId(), type: 'stroke', ink: cleanInk(style.ink), w: num(style.w, 0.02, 1e-5, 10), a: num(style.a, 1, 0.02, 1),
    beads: Math.round(num(style.beads, 0, 0, 12)), speed: num(style.speed, 1, -16, 16), r: num(style.r, 0, 0, 10),
    parts: parts.map((p) => ({ h: Array.from(p.h), hv: p.hv, pts: p.pts })),
  };
}

/**
 * A moving thing stood at the point P of the surface (the piece's frame) with the heading D there (null: some
 * heading). `type`: 'wheel', 'cannon' or 'pulse'; `opts`: what the thing is made with.
 */
export function makeElement(set, locate, type, P, D, opts = {}) {
  if (type !== 'wheel' && type !== 'cannon' && type !== 'pulse') return null;
  const kind = set.kind, loc = locate(fixPoint(kind, P));
  const q = fixPoint(kind, apply3(loc.f, P));
  const dir = (D && fixDir(kind, q, apply3(loc.f, D))) || someDir(kind, q);
  const base = { id: nextId(), type, ink: cleanInk(opts.ink), w: num(opts.w, 0.02, 1e-5, 10), a: num(opts.a, 1, 0.02, 1), q, dir, h: Array.from(loc.g), hv: loc.vi, phase: num(opts.phase, 0, -64, 64) };
  if (type === 'wheel') return { ...base, r: num(opts.r, 0.2, 1e-4, 20), n: Math.round(num(opts.n, 6, 1, 24)), speed: num(opts.speed, 1, -32, 32) };
  if (type === 'cannon') return { ...base, r: num(opts.r, 0.04, 1e-4, 5), n: Math.round(num(opts.n, 2, 1, 12)), speed: num(opts.speed, 2, 1e-3, 200), life: num(opts.life, 1, 0.05, 24), closed: null };
  return { ...base, n: Math.round(num(opts.n, 1, 1, 12)), speed: num(opts.speed, 1, 1e-3, 50), life: num(opts.life, 1, 0.05, 8) };
}

/** The thing added to the drawing (one step of undo takes it away). */
export function addItem(dr, item) { if (!item) return null; commit(dr, dr.items.concat([item])); return item; }

/** The thing of this id put in another's place (a change of its speed, what Solve found): one step of undo. */
export function replaceItem(dr, id, next, { quiet = false } = {}) {
  const i = dr.items.findIndex((x) => x.id === id);
  if (i < 0 || !next) return false;
  const items = dr.items.slice();
  items[i] = { ...next, id };
  if (quiet) { dr.items = items; dr.rev++; } else commit(dr, items);
  return true;
}
/** Several changes as one step of undo: `changes` is [[id, next], …]. */
export function replaceItems(dr, changes) {
  const items = dr.items.slice();
  let any = false;
  for (const [id, next] of changes) { const i = items.findIndex((x) => x.id === id); if (i >= 0 && next) { items[i] = { ...next, id }; any = true; } }
  if (any) commit(dr, items);
  return any;
}
export function removeItems(dr, ids) {
  const gone = new Set(ids), items = dr.items.filter((x) => !gone.has(x.id));
  if (items.length === dr.items.length) return 0;
  const n = dr.items.length - items.length;
  commit(dr, items);
  return n;
}

/** How far a thing reaches from its own place (a wheel's rim, a ring at its widest; a cannon's balls are folded and reach nowhere). */
export function reachOf(item) {
  if (item.type === 'wheel') return item.r + item.w;
  if (item.type === 'pulse') return item.speed * item.life + item.w;
  if (item.type === 'cannon') return 3 * item.r + item.w;
  return 0;
}

/** The things of the drawing that stand within `rad` of the point P (anywhere on the surface): their ids, the last made first. */
export function hitItems(dr, set, locate, P, rad) {
  const kind = set.kind, loc = locate(fixPoint(kind, P)), q = fixPoint(kind, apply3(loc.f, P));
  // (the point as the piece has it, and as each piece next door would: a thing that lies along a wall is found from either side)
  const looks = [q];
  for (const wl of set.walls) looks.push(fixPoint(kind, apply3(wl.g, q)));
  const out = [];
  for (let k = dr.items.length - 1; k >= 0; k--) {
    const it = dr.items[k];
    let hit = false;
    if (it.type === 'stroke') {
      const lim = rad + it.w / 2;
      for (const part of it.parts) {
        const p = part.pts;
        for (const x of looks) {
          if (p.length === 3) { if (dist(kind, x, p) <= lim) hit = true; }
          for (let i = 3; i + 2 < p.length && !hit; i += 3) if (distToStretch(kind, x, [p[i - 3], p[i - 2], p[i - 1]], [p[i], p[i + 1], p[i + 2]]) <= lim) hit = true;
          if (hit) break;
        }
        if (hit) break;
      }
    } else {
      const lim = rad + (it.type === 'wheel' ? it.r : it.type === 'cannon' ? 4 * it.r : 0.5 * rad);
      for (const x of looks) if (dist(kind, x, it.q) <= lim) { hit = true; break; }
    }
    if (hit) out.push(it.id);
  }
  return out;
}

/**
 * The values of the drawing's symmetries, worked out anew: after the assignment of "Time + Color" has changed, or
 * the drawing was read from a store. `set.p0` is a point no symmetry leaves where it is, so the copy it is carried
 * into says which symmetry h is.
 */
export function revalue(dr, set, locate) {
  const kind = set.kind, of = (h) => locate(fixPoint(kind, apply3(h, set.p0))).vi;
  for (const it of dr.items) {
    if (it.type === 'stroke') for (const p of it.parts) p.hv = of(p.h); else it.hv = of(it.h);
  }
  dr.rev++;
}

/** How far the drawing reaches from the point c of the piece, at most (so that the walk over the copies knows how large a copy is). */
export function reachFrom(dr, kind, c) {
  let far = 0;
  for (const it of dr.items) {
    if (it.type === 'stroke') {
      for (const part of it.parts) for (let i = 0; i + 2 < part.pts.length; i += 3) far = Math.max(far, dist(kind, c, [part.pts[i], part.pts[i + 1], part.pts[i + 2]]) + it.w / 2 + (it.r || 0));
    } else far = Math.max(far, dist(kind, c, it.q) + reachOf(item0(it)));
  }
  return far;
}
const item0 = (it) => it;

/** How long a stroke is, over all its parts. */
export const strokeLength = (kind, st) => st.parts.reduce((s, p) => s + runLength(kind, p.pts), 0);

// ---- a drawing as text, to keep ------------------------------------------------------------------------------
const r6 = (x) => Math.round(x * 1e6) / 1e6;
const packPts = (kind, pts) => {
  const out = [];
  for (let i = 0; i + 2 < pts.length; i += 3) { out.push(r6(pts[i]), r6(pts[i + 1])); if (kind === 'S') out.push(r6(pts[i + 2])); }
  return out;
};
const unpackPts = (kind, a) => {
  const out = [], k = kind === 'S' ? 3 : 2;
  for (let i = 0; i + k - 1 < a.length; i += k) { const p = fixPoint(kind, [a[i], a[i + 1], kind === 'S' ? a[i + 2] : 0]); out.push(p[0], p[1], p[2]); }
  return out;
};
const packDir = (kind, d) => (kind === 'E' ? [r6(d[0]), r6(d[1])] : [r6(d[0]), r6(d[1]), r6(d[2])]);

/** The drawing as a plain object (JSON), for the browser's store: { v, kind, items }. */
export function packDrawing(dr, kind) {
  return {
    v: DRAW_VERSION, kind,
    items: dr.items.map((it) => {
      if (it.type === 'stroke') return { t: 's', ink: it.ink, w: r6(it.w), a: r6(it.a), b: it.beads || 0, sp: r6(it.speed), r: r6(it.r || 0), parts: it.parts.map((p) => ({ h: p.h, p: packPts(kind, p.pts) })) };
      const o = { t: it.type[0], ink: it.ink, w: r6(it.w), a: r6(it.a), q: packPts(kind, it.q), d: packDir(kind, it.dir), h: it.h, n: it.n, sp: it.speed, ph: it.phase };
      if (it.type === 'wheel') o.r = it.r;
      if (it.type === 'cannon') { o.r = it.r; o.life = it.life; if (it.closed) o.closed = it.closed; }
      if (it.type === 'pulse') o.life = it.life;
      return o;
    }),
  };
}

const okMat = (h) => Array.isArray(h) && h.length === 9 && h.every(Number.isFinite);
/** A drawing from what packDrawing made, or null where it is not one for a surface of this kind. Its values are to be worked out (revalue). */
export function unpackDrawing(o, kind) {
  if (!o || o.v !== DRAW_VERSION || o.kind !== kind || !Array.isArray(o.items)) return null;
  const dr = createDrawing();
  for (const it of o.items) {
    if (!it || typeof it !== 'object') continue;
    if (it.t === 's') {
      const parts = (Array.isArray(it.parts) ? it.parts : []).filter((p) => p && okMat(p.h) && Array.isArray(p.p) && p.p.every(Number.isFinite)).map((p) => ({ h: p.h.slice(), hv: 0, pts: unpackPts(kind, p.p) })).filter((p) => p.pts.length >= 3);
      if (!parts.length) continue;
      dr.items.push({ id: nextId(), type: 'stroke', ink: cleanInk(it.ink), w: num(it.w, 0.02, 1e-5, 10), a: num(it.a, 1, 0.02, 1), beads: Math.round(num(it.b, 0, 0, 12)), speed: num(it.sp, 1, -16, 16), r: num(it.r, 0, 0, 10), parts });
      continue;
    }
    const type = it.t === 'w' ? 'wheel' : it.t === 'c' ? 'cannon' : it.t === 'p' ? 'pulse' : '';
    if (!type || !okMat(it.h) || !Array.isArray(it.q) || !Array.isArray(it.d)) continue;
    const q = unpackPts(kind, it.q);
    if (q.length < 3) continue;
    const dir = fixDir(kind, q, kind === 'E' ? [it.d[0], it.d[1], 0] : it.d) || someDir(kind, q);
    const base = { id: nextId(), type, ink: cleanInk(it.ink), w: num(it.w, 0.02, 1e-5, 10), a: num(it.a, 1, 0.02, 1), q, dir, h: it.h.slice(), hv: 0, phase: num(it.ph, 0, -64, 64) };
    if (type === 'wheel') dr.items.push({ ...base, r: num(it.r, 0.2, 1e-4, 20), n: Math.round(num(it.n, 6, 1, 24)), speed: num(it.sp, 1, -32, 32) });
    else if (type === 'cannon') dr.items.push({ ...base, r: num(it.r, 0.04, 1e-4, 5), n: Math.round(num(it.n, 2, 1, 12)), speed: num(it.sp, 2, 1e-3, 200), life: num(it.life, 1, 0.05, 24), closed: it.closed && typeof it.closed === 'object' ? it.closed : null });
    else dr.items.push({ ...base, n: Math.round(num(it.n, 1, 1, 12)), speed: num(it.sp, 1, 1e-3, 50), life: num(it.life, 1, 0.05, 8) });
  }
  return dr;
}

/**
 * A first drawing for a surface nobody has drawn on: a wheel, a cannon and a short stroke round the piece's own
 * point, sized by the room the piece has (`room`: how far its nearest wall is), so that the print shows what it
 * is before the first stroke. Not a step of undo.
 */
export function starterDrawing(set, locate, room) {
  const kind = set.kind, dr = createDrawing(), c = set.q || set.p0;
  const r = Math.max(1e-3, Math.min(room, kind === 'S' ? 0.6 : 1.2));
  const d0 = someDir(kind, c);
  const wheel = makeElement(set, locate, 'wheel', c, d0, { ink: 'c0', r: 0.42 * r, n: 5, speed: 1, w: 0.05 * r });
  const from = step(kind, c, turned(kind, c, d0, 2.2), 0.62 * r);
  const cannon = makeElement(set, locate, 'cannon', from, turned(kind, from, fixDir(kind, from, d0) || someDir(kind, from), 0.9), { ink: 'c1', r: 0.07 * r, n: 2, speed: 5 * r, life: 1, w: 0.05 * r });
  const pts = [];
  for (let i = 0; i <= 24; i++) {
    const a = -0.5 + (1.9 * i) / 24, p = step(kind, c, turned(kind, c, d0, a), r * (0.62 + 0.1 * Math.sin(5 * a)));
    pts.push(p[0], p[1], p[2]);
  }
  const stroke = makeStroke(set, locate, pts, { ink: '#f2b134', w: 0.045 * r, a: 1 });
  dr.items = [stroke, wheel, cannon].filter(Boolean);
  dr.starter = true;
  return dr;
}

export { toward as _toward, I3 as _I3 };

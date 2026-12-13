// draw-motion.js — where the moving things of a drawing stand at a time, and what Solve makes of them.
//
// Every moving thing is a plain function of the time: a wheel's turn, how far a ball has gone along its way, how wide
// a ring has grown. So a copy of the piece whose value under "Time + Color" stands the part τ of the period later
// shows the thing as the home copy had it that much earlier, and nothing has to be stepped or kept.
//
// Free and looped (his words, Sat 12 Dec 2026: "Without constraints, the animation can just continue symmetrically
// without looping, but once I start adding constraints, looping kicks in … Maybe it animates approximately, but
// there is an extra button called 'Solve,' which does the Newton steps and solves for the orbit. Until then, it
// just shows something approximate."):
//   free     no offset in time is on. The time runs on; a wheel turns at whatever speed it was given, a ball flies
//            its way and fades out at the end of it.
//   looped   an offset in time is on, and the picture has to come round in one period for the copies to agree with
//            one another: the time is taken within the period. What does not fit shows as a seam: a wheel whose
//            speed is no whole number of spokes a period jumps when the period begins again, and a ball still ends
//            in mid air.
//   solved   Solve makes the things fit. A wheel's speed is taken to the nearest that closes. A cannon's aim, its
//            place across the aim and the length of the ball's way are moved, by Newton's steps, until the ball
//            comes in at a copy of the cannon along that copy's own aim; and its speed is set so that it comes in
//            at the moment that copy fires, the copy's own offset in time counted. From then on a ball never ends:
//            each one arrives as the next one leaves.
// Pure: no DOM, no WebGL.

import { apply3 } from './tc-group.js';
import { TC_PERIOD } from './tc-store.js';
import { mink, dot3, fixPoint, fixDir, someDir, dist, step, heading, toward, left, turned, flight, alongFlight, runLength } from './draw-geom.js';

export const DRAW_PERIOD = TC_PERIOD;
const TAU = 2 * Math.PI;

/** The time a copy shows: the home copy's, the part `tau` of the period earlier; in a loop, within the period. */
export function copyTime(t, tau, T, loop) {
  const u = t - tau * T;
  return loop ? u - T * Math.floor(u / T) : u;
}

/** A wheel's turn at the time u (radians, anticlockwise). */
export const wheelTurn = (el, u, T) => TAU * (el.phase + (el.speed * u) / T);

/** How far a wheel is from closing in a loop: the turn it jumps by when the period begins again (radians, within half a spoke's step), 0 where its speed fits. */
export function wheelSeam(el) {
  const k = el.speed * el.n, off = k - Math.round(k);
  return (TAU * off) / el.n;
}
/** The wheel with the nearest speed that closes (a whole number of spokes a period; never 0 unless it stood still). */
export function closeWheel(el) {
  if (el.speed === 0) return el;
  let k = Math.round(el.speed * el.n);
  if (k === 0) k = el.speed > 0 ? 1 : -1;
  return { ...el, speed: k / el.n };
}

/**
 * A cannon's way: { legs (draw-geom.js, flight), len, life (seconds a ball lasts), v (a ball's speed, a second),
 * every (seconds between two balls) }. `T`: the period.
 */
export function cannonWay(set, el, T = DRAW_PERIOD) {
  const len = el.speed * el.life;
  return { legs: flight(set, el.q, el.dir, len), len, life: el.life * T, v: el.speed / T, every: T / el.n };
}

/**
 * The balls of a cannon in the air at the time u: [{ s (how far along the way), k (the part of its life it has
 * had, 0 to 1), j (which ball) }], the oldest first. Into `out`.
 */
export function ballsAt(el, way, u, out = []) {
  out.length = 0;
  const D = way.every, S = way.life;
  const j1 = Math.floor(u / D - el.phase + 1e-9), j0 = Math.ceil((u - S) / D - el.phase + 1e-9);
  for (let j = j0; j <= j1; j++) {
    const age = u - (j + el.phase) * D;
    if (age < 0 || age >= S) continue;
    out.push({ s: Math.min(way.len, way.v * age), k: age / S, j });
  }
  return out;
}

/** The rings of a pulse at the time u: [{ rho (how wide), k (the part of its life) }]. */
export function ringsAt(el, u, T, out = []) {
  out.length = 0;
  const D = T / el.n, S = el.life * T, v = el.speed / T;
  const j1 = Math.floor(u / D - el.phase + 1e-9), j0 = Math.ceil((u - S) / D - el.phase + 1e-9);
  for (let j = j0; j <= j1; j++) {
    const age = u - (j + el.phase) * D;
    if (age < 0 || age >= S) continue;
    out.push({ rho: v * age, k: age / S, j });
  }
  return out;
}

/** A stroke's parts with how far along the stroke each begins: [{ part, s0, len }], and the whole length. */
export function strokeWay(kind, st) {
  const legs = [];
  let s = 0;
  for (const part of st.parts) { const len = runLength(kind, part.pts); legs.push({ part, s0: s, len }); s += len; }
  return { legs, len: s };
}
/** The beads of a stroke at the time u: [{ s (how far along), k (the part of the way) }]. A bead runs the stroke `speed` times a period, from its first point to its last. */
export function beadsAt(st, way, u, T, out = []) {
  out.length = 0;
  for (let i = 0; i < st.beads; i++) {
    const f = (st.speed * u) / T + i / st.beads, k = f - Math.floor(f);
    out.push({ s: k * way.len, k });
  }
  return out;
}
/** The point of a stroke the length s along it: { x, d, part }. */
export function alongStroke(kind, way, s) {
  let leg = way.legs[0];
  for (const l of way.legs) { if (s >= l.s0) leg = l; else break; }
  const p = leg.part.pts;
  let rest = Math.max(0, s - leg.s0);
  for (let i = 3; i + 2 < p.length; i += 3) {
    const a = [p[i - 3], p[i - 2], p[i - 1]], b = [p[i], p[i + 1], p[i + 2]], to = toward(kind, a, b);
    if (!to.d) continue;
    if (rest <= to.s || i + 5 >= p.length) return { x: step(kind, a, to.d, Math.min(rest, to.s)), d: heading(kind, a, to.d, Math.min(rest, to.s)), part: leg.part };
    rest -= to.s;
  }
  const a = [p[0], p[1], p[2]];
  return { x: a, d: someDir(kind, a), part: leg.part };
}

// ---- Solve -------------------------------------------------------------------------------------------------------
/**
 * How far the state (x, d) is from the state (y, e), read at x: [along d, across it to the left, the turn from d to
 * e]. The last one is right where the two points are one, and that is where it is driven to.
 */
function offBy(kind, x, d, y, e) {
  const to = toward(kind, x, y), n = left(kind, x, d), ip = kind === 'H' ? mink : dot3;
  const along = to.d ? to.s * ip(to.d, d) : 0, across = to.d ? to.s * ip(to.d, n) : 0;
  return [along, across, Math.atan2(ip(e, n), ip(e, d))];
}

/**
 * Where the ball of a cannon stood at (q, d) ends after the length len, against the nearest copy of that cannon:
 * { off: [along, across, turn], gap (one number: how far off, the turn counted as a length by `reach`), hv (the
 * value of the symmetry that carries the cannon to that copy, as seen from where the ball began), legs }.
 * `locate`: tc-kernel.js, tcLocate on the set's tc.
 */
export function closing(set, locate, q, d, len, reach = 1) {
  const kind = set.kind, N = set.N || 1, mulT = set.mul, inv = set.tc && set.tc.inv;
  const legs = flight(set, q, d, len), end = alongFlight(kind, legs, len), last = legs[legs.length - 1];
  // (the cannon as the piece has it, and as each piece next door has it: one of them is the nearest to where the ball ends)
  const loc = locate(fixPoint(kind, q)), q0 = fixPoint(kind, apply3(loc.f, q)), d0 = fixDir(kind, q0, apply3(loc.f, d)) || someDir(kind, q0);
  const fv = inv ? inv[loc.vi] : 0;
  let best = null;
  const look = (g, gv) => {
    const y = g ? fixPoint(kind, apply3(g, q0)) : q0, e = g ? fixDir(kind, y, apply3(g, d0)) || d0 : d0;
    const off = offBy(kind, end.x, end.d, y, e), gap = Math.hypot(off[0], off[1], reach * off[2]);
    if (!best || gap < best.gap) best = { off, gap, gv };
  };
  look(null, 0);
  for (const wl of set.walls) look(wl.g, wl.vi);
  const hv = mulT ? mulT[mulT[last.hv * N + best.gv] * N + fv] : 0;
  return { off: best.off, gap: best.gap, hv, legs };
}

/**
 * The step δ with (A + λ·scale) δ = b for a symmetric 3×3 A (JᵀJ), taken along A's own directions: a direction A
 * says nothing about (the place of a cannon across its aim, on a plane where every line of that heading closes) is
 * left alone, so that the step is the least one that does the work.
 */
function dampedStep(A, b, lam) {
  // (A's own directions and their weights, by Jacobi's turns)
  const a = [[A[0], A[1], A[2]], [A[3], A[4], A[5]], [A[6], A[7], A[8]]], v = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  for (let sweep = 0; sweep < 24; sweep++) {
    const off = Math.abs(a[0][1]) + Math.abs(a[0][2]) + Math.abs(a[1][2]);
    if (!(off > 1e-300)) break;
    for (let p = 0; p < 2; p++) for (let q = p + 1; q < 3; q++) {
      if (!(Math.abs(a[p][q]) > 1e-300)) continue;
      const th = (a[q][q] - a[p][p]) / (2 * a[p][q]), t = Math.sign(th || 1) / (Math.abs(th) + Math.sqrt(th * th + 1)), c = 1 / Math.sqrt(t * t + 1), sn = t * c;
      for (let k = 0; k < 3; k++) { const akp = a[k][p], akq = a[k][q]; a[k][p] = c * akp - sn * akq; a[k][q] = sn * akp + c * akq; }
      for (let k = 0; k < 3; k++) { const apk = a[p][k], aqk = a[q][k]; a[p][k] = c * apk - sn * aqk; a[q][k] = sn * apk + c * aqk; }
      for (let k = 0; k < 3; k++) { const vkp = v[k][p], vkq = v[k][q]; v[k][p] = c * vkp - sn * vkq; v[k][q] = sn * vkp + c * vkq; }
    }
  }
  const w = [a[0][0], a[1][1], a[2][2]], top = Math.max(w[0], w[1], w[2]);
  if (!(top > 0)) return null;
  const out = [0, 0, 0];
  for (let i = 0; i < 3; i++) {
    if (!(w[i] > 1e-10 * top)) continue;
    const along = v[0][i] * b[0] + v[1][i] * b[1] + v[2][i] * b[2], k = along / (w[i] * (1 + lam));
    out[0] += k * v[0][i]; out[1] += k * v[1][i]; out[2] += k * v[2][i];
  }
  return out;
}

/**
 * Solve for one cannon: its place moved across its aim, its aim turned and the ball's way made longer or shorter,
 * by Newton's steps (damped, the way Levenberg and Marquardt damp them), until the ball comes in at a copy of the
 * cannon along that copy's own aim. Then the speed, so that it comes in as that copy fires.
 *   { ok, steps: [{ q, dir, len, gap }] (the first is where it began), el (the cannon as solved; the one given where
 *     it failed), gap, why }
 * `tauOf(hv)`: the part of the period the copies of the value hv stand later by (0 where no offset is on).
 */
export function solveCannon(set, locate, el, T = DRAW_PERIOD, { tauOf = () => 0, most = 40, tol = 1e-9, starts = 5 } = {}) {
  const kind = set.kind, q0 = el.q, d0 = el.dir, len0 = el.speed * el.life;
  // (the turn counts as a length by how far a turn of the aim moves the end of the way)
  const reach = Math.max(0.05, Math.min(4, kind === 'E' ? len0 : kind === 'H' ? Math.sinh(Math.min(len0, 3)) : Math.abs(Math.sin(len0)) + 0.2));
  const state = (z) => {
    const n = left(kind, q0, d0), q = fixPoint(kind, step(kind, q0, n, z[0]));
    // (the aim carried across with the place, then turned)
    const carried = fixDir(kind, q, left(kind, q, heading(kind, q0, n, z[0])).map((x) => -x)) || d0;
    return { q, d: turned(kind, q, carried, z[1]), len: z[2] };
  };
  const resid = (z) => { const s = state(z); if (!(s.len > 1e-6)) return null; const c = closing(set, locate, s.q, s.d, s.len, reach); return { r: [c.off[0], c.off[1], reach * c.off[2]], c, s }; };
  const norm = (r) => Math.hypot(r[0], r[1], r[2]);
  // -- where to begin: the way as it is, and the lengths near it at which the ball passes nearest a copy
  const begins = [[0, 0, len0]];
  {
    const cand = [];
    for (let i = 0; i <= 60; i++) { const L = len0 * (0.35 + (2.25 * i) / 60), f = resid([0, 0, L]); if (f) cand.push({ L, g: norm(f.r) }); }
    const mins = cand.filter((c, i) => (i === 0 || c.g <= cand[i - 1].g) && (i === cand.length - 1 || c.g <= cand[i + 1].g)).sort((a, b) => a.g - b.g);
    for (const c of mins.slice(0, Math.max(0, starts - 1))) begins.push([0, 0, c.L]);
  }
  let found = null;
  const first = resid([0, 0, len0]);
  for (const z0 of begins) {
    let z = z0.slice(), f = resid(z);
    if (!f) continue;
    const steps = [{ q: f.s.q, dir: f.s.d, len: f.s.len, gap: norm(f.r) }];
    let lam = 1e-3, ok = false;
    for (let it = 0; it < most; it++) {
      const g0 = norm(f.r);
      if (g0 < tol) { ok = true; break; }
      // (how the end moves with each unknown, from a small step either way)
      const J = new Array(9), hs = [1e-6, 1e-6 / (1 + (kind === 'H' ? Math.sinh(Math.min(z[2], 12)) : z[2])), 1e-6];
      let bad = false;
      for (let k = 0; k < 3; k++) {
        const zp = z.slice(), zm = z.slice();
        zp[k] += hs[k]; zm[k] -= hs[k];
        const fp = resid(zp), fm = resid(zm);
        if (!fp || !fm) { bad = true; break; }
        for (let i = 0; i < 3; i++) J[3 * i + k] = (fp.r[i] - fm.r[i]) / (2 * hs[k]);
      }
      if (bad) break;
      let moved = false;
      for (let tries = 0; tries < 12 && !moved; tries++) {
        // ((JᵀJ)(1 + λ) δ = −Jᵀ r, along JᵀJ's own directions)
        const A = new Array(9).fill(0), b = [0, 0, 0];
        for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { let s = 0; for (let k = 0; k < 3; k++) s += J[3 * k + i] * J[3 * k + j]; A[3 * i + j] = s; }
        for (let i = 0; i < 3; i++) { let s = 0; for (let k = 0; k < 3; k++) s += J[3 * k + i] * f.r[k]; b[i] = -s; }
        const dz = dampedStep(A, b, lam);
        if (dz) {
          const zn = [z[0] + dz[0], z[1] + dz[1], z[2] + dz[2]], fn = resid(zn);
          if (fn && norm(fn.r) < g0) { z = zn; f = fn; lam = Math.max(1e-9, lam / 4); moved = true; break; }
        }
        lam *= 6;
      }
      if (!moved) break;
      steps.push({ q: f.s.q, dir: f.s.d, len: f.s.len, gap: norm(f.r) });
    }
    if (!ok && norm(f.r) < 1e3 * tol) ok = true;
    if (!ok) continue;
    // (of the ways that close, the one that asks the least of the cannon as he stood it)
    const cost = Math.abs(z[0]) + reach * Math.abs(z[1]) + 0.25 * Math.abs(z[2] - len0);
    if (!found || cost < found.cost) found = { z, f, steps, cost };
  }
  if (!found) return { ok: false, steps: first ? [{ q: first.s.q, dir: first.s.d, len: first.s.len, gap: norm(first.r) }] : [], el, gap: first ? norm(first.r) : Infinity, why: 'no closed way near this aim' };
  // -- the cannon as solved: stood in the piece again, and timed
  const s = found.f.s, stood = restand(set, locate, el, s.q, s.d);
  const tau = tauOf(found.f.c.hv), every = T / el.n, vWas = el.speed / T;
  // (the ball comes in as the copy fires: after a whole number of the times between two balls, and the copy's own offset)
  let j = Math.round((s.len / vWas - tau * T) / every);
  while (!((j * every + tau * T) > 1e-6 * T)) j++;
  const lifeS = j * every + tau * T, life = lifeS / T, speed = s.len / life;
  const solved = { ...stood, life, speed, closed: { len: s.len, legs: found.f.c.legs.length, gap: norm(found.f.r), hv: found.f.c.hv } };
  return { ok: true, steps: found.steps, el: solved, gap: norm(found.f.r), why: '' };
}

/**
 * A folded thing stood at the point q with the heading d, both given as the copy it stands in has them (q need not
 * lie in the piece): the thing in the piece again, with the symmetry and the value of the copy it is in now.
 */
export function restand(set, locate, el, q, d) {
  const kind = set.kind, N = set.N || 1, loc = locate(fixPoint(kind, q));
  const q1 = fixPoint(kind, apply3(loc.f, q)), dir = fixDir(kind, q1, apply3(loc.f, d)) || someDir(kind, q1);
  return { ...el, q: q1, dir, h: mul3x(el.h, loc.g), hv: set.mul ? set.mul[el.hv * N + loc.vi] : 0 };
}

/** How near a ball must come in for its way to count as closed, by the length of the way (1 for a shorter one). */
export const CLOSED_TOL = 1e-5;
/**
 * What the way of a folded cannon closes on, or null where it does not close: the ball comes in at a copy of the
 * cannon along that copy's aim, and at a moment that copy fires. { len, legs, gap, hv }. Worked out from the cannon
 * and the piece alone, so that a cannon is closed for as long as it is, and no longer: another shape of the surface
 * or another assignment of "Time + Color" opens it again.
 */
export function closedOf(set, locate, el) {
  const len = el.speed * el.life;
  if (!(len > 0)) return null;
  const c = closing(set, locate, el.q, el.dir, len, 1);
  if (!(c.gap <= CLOSED_TOL * Math.max(1, len))) return null;
  const tc = set.on ? set.tc : null, tau = tc && tc.m > 1 ? tc.vals[c.hv].t / tc.m : 0;
  const k = (el.life - tau) * el.n, whole = Math.round(k);
  if (whole < 0 || Math.abs(k - whole) > 1e-6 * Math.max(1, Math.abs(k))) return null;
  return { len, legs: c.legs.length, gap: c.gap, hv: c.hv };
}
const mul3x = (A, B) => [
  A[0] * B[0] + A[1] * B[3] + A[2] * B[6], A[0] * B[1] + A[1] * B[4] + A[2] * B[7], A[0] * B[2] + A[1] * B[5] + A[2] * B[8],
  A[3] * B[0] + A[4] * B[3] + A[5] * B[6], A[3] * B[1] + A[4] * B[4] + A[5] * B[7], A[3] * B[2] + A[4] * B[5] + A[5] * B[8],
  A[6] * B[0] + A[7] * B[3] + A[8] * B[6], A[6] * B[1] + A[7] * B[4] + A[8] * B[7], A[6] * B[2] + A[7] * B[5] + A[8] * B[8],
];

/**
 * How far the drawing is from closing: { wheels: [{ id, seam }], cannons: [{ id, gap, closed }], worst }. A wheel's
 * seam counts in a loop only (free, any speed will do).
 */
export function gapsOf(items, set, locate, loop) {
  const wheels = [], cannons = [], beads = [];
  let worst = 0;
  for (const it of items) {
    if (it.type === 'wheel') { const seam = loop ? Math.abs(wheelSeam(it)) : 0; wheels.push({ id: it.id, seam }); worst = Math.max(worst, seam * it.r); }
    if (it.type === 'stroke' && it.beads > 0) { const off = loop ? Math.abs(it.speed - Math.round(it.speed)) : 0; beads.push({ id: it.id, seam: off }); worst = Math.max(worst, off); }
    if (it.type === 'cannon') {
      if (it.closed) { cannons.push({ id: it.id, gap: it.closed.gap || 0, closed: true }); continue; }
      const c = closing(set, locate, it.q, it.dir, it.speed * it.life, 1);
      cannons.push({ id: it.id, gap: c.gap, closed: false });
      worst = Math.max(worst, c.gap);
    }
  }
  return { wheels, cannons, beads, worst };
}

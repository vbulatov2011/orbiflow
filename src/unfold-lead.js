// unfold-lead.js — where a point of The Folding's closed surface starts on the page's figure, for the five flat
// surfaces whose figure is not a ball of cone points or a plate: the tube (**), the Möbius band (*x), the ball with a
// handle (o) and the balls with two cone points and a mirror's neck (22*) or cross-cap (22x). Pure: no DOM, no WebGL.
//
// His words, 10 Dec 2026: "Some of the wallpaper groups: the transition is a little clunky. Make the transition
// better." Until then the first four went from the page's figure to The Folding's by a fade: two different shapes, one
// through the other, for a second and a half. Here each gets a motion, as the pillows and the plates have: every
// point of the sheet starts on the page's own figure and travels straight to where The Folding has it.
//
// Each plan answers, for unfold.js's placeOnFigure:
//   kind    the name of the motion ('tube', 'band', 'handle', 'pouch', 'crosscap')
//   turn    how The Folding's world is to stand in the picture's plane for this figure (radians), or undefined to
//           keep the stand-in's
//   match   Map: a class of marked points -> the page's feature it is, where the plan decides it (the pouch)
//   make(sim) -> start(x, y, z, sd, out): for a point of the closed surface (The Folding's coordinates; sd: +1 the
//           leaf toward the eye, -1 the other), where it starts, in the WORLD. sim is the place (toWorld, sc).
// A plan is null where the figure is not the one it knows: the caller then fades, as before.
//
// The page's figure, as figure.js poses it and gl3.js draws it (the world's y is toward the eye at home, z is up):
//   **   pieces[0].tube: variant 'annulus', an upright cylinder of radius waistR and half height halfH about the
//        piece's middle (gl3-mesh.js, emitTube).
//   *x   variant 'mobius': the band (waistR + w cos(u/2)) (cos u, sin u), w sin(u/2), w in [-halfH, halfH], tipped
//        back by MOBIUS_TILT about the world's x (gl3-mesh.js's own number, read from there). Its half twist is left-handed. The Folding's own band is the mirror
//        image (its ring is drawn in a left-handed frame: folds/roll.js, mobiusFold), and no motion takes a band to
//        its mirror image without passing through itself: unfold.js asks The Folding for the other twist
//        (tune.twist -1), which it has always offered.
//   o    a ball with two ports and one handle: a tube of radius rho along tubes[0].path, from rim to rim.
//   22*  a ball with two spikes and a neck that ends in the mirror's rim.
// A neck's profile is gl3.js's neckRings (a Hermite curve from the ball to the rim), a spike's is spikeRings
// (R + h (1 - g / th0)^1.5 at the angle g from its axis): both are repeated here, and test/unfold-lead.test.js holds
// them to the page's own numbers.

import { MOBIUS_TILT, MOBIUS_FLARE, crosscapPoint, CROSSCAP_ANGLE_POWER } from './gl3-mesh.js';
import { form, apply, footOn, dist, fromDisc, ORIGIN } from './vendor/folding/hyperbolic/h2.js';
import { COLLAR } from './vendor/folding/hyperbolic/mesh.js';

export { MOBIUS_TILT, MOBIUS_FLARE };

const TAU = 2 * Math.PI;
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const clampNum = (x, a, b) => (x < a ? a : x > b ? b : x);
const unit3 = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };

/**
 * A neck's profile (gl3.js, neckRings): for the angle g from the neck's axis, how far the surface is from the ball's
 * middle. R: the ball's radius; e: the end ({ thB, rimH, rimR, blend }).
 * -> { rim: the angle of the rim, foot: where the neck leaves the ball (thB), at(g) }
 * Past the foot it is the ball's own radius; inside the rim, the rim's.
 */
export function neckProfile(R, e, m = 64) {
  const thB = e.thB, p0x = R * Math.cos(thB), p0y = R * Math.sin(thB), p1x = e.rimH, p1y = e.rimR;
  const t0x = Math.sin(thB), t0y = -Math.cos(thB);
  const chx = p1x - p0x, chy = p1y - p0y, L = Math.hypot(chx, chy);
  let t1x = L > 1e-6 ? chx / L : t0x, t1y = L > 1e-6 ? chy / L : t0y;
  const blend = Number.isFinite(e.blend) ? e.blend : 0;
  t1x = t1x + (1 - t1x) * blend; t1y = t1y * (1 - blend);
  const l1 = Math.hypot(t1x, t1y) || 1; t1x /= l1; t1y /= l1;
  const G = new Float64Array(m + 1), Rd = new Float64Array(m + 1);
  for (let i = 0; i <= m; i++) {
    const t = i / m, h00 = 2 * t * t * t - 3 * t * t + 1, h10 = t * t * t - 2 * t * t + t, h01 = -2 * t * t * t + 3 * t * t, h11 = t * t * t - t * t;
    const A = h00 * p0x + h10 * t0x * L + h01 * p1x + h11 * t1x * L, B = Math.max(0, h00 * p0y + h10 * t0y * L + h01 * p1y + h11 * t1y * L);
    G[i] = Math.atan2(B, A); Rd[i] = Math.hypot(A, B);
  }
  // (the angle falls from the foot to the rim: where the curve should turn back for a moment, the table is held level)
  for (let i = 1; i <= m; i++) if (G[i] > G[i - 1]) G[i] = G[i - 1];
  const rim = G[m], foot = G[0];
  return {
    rim, foot, rimRadius: Rd[m],
    at(g) {
      if (!(g < foot)) return R;
      if (g <= rim) return Rd[m];
      let lo = 0, hi = m;                                                     // G[lo] >= g > G[hi]
      while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (G[mid] >= g) lo = mid; else hi = mid; }
      const d = G[lo] - G[hi], f = d > 1e-12 ? (G[lo] - g) / d : 0;
      return Rd[lo] + (Rd[hi] - Rd[lo]) * f;
    },
  };
}

/**
 * How far a ball of the page's figure reaches along a direction: its radius, with its spikes and its necks.
 * piece: a pose's piece with no shape of its own ({ c, R, ends }). -> (d: unit) => the distance from its middle, or
 * null for a ball with an end this does not know (a cross-cap; a cusp, unless hornLog is given).
 * hornLog: a cusp's horn stands h s^1.5 high at the angle g from its axis, s = ln(th0 / g) / hornLog, 1 at most
 * (gl3.js, hornRings; unfold.js, HORN_LOG).
 */
export function ballReach(piece, hornLog = 0) {
  const R = piece.R, spikes = [], necks = [];
  for (const e of piece.ends || []) {
    if (e.kind === 'spike' && (!e.cusp || hornLog > 0)) spikes.push({ dir: e.dir, th0: e.th0, h: e.h, cusp: !!e.cusp });
    else if ((e.kind === 'neck' || e.kind === 'port' || e.kind === 'mirror') && Number.isFinite(e.thB) && Number.isFinite(e.rimH) && Number.isFinite(e.rimR)) necks.push({ dir: e.dir, prof: neckProfile(R, e) });
    else return null;
  }
  return (d) => {
    let r = R;
    for (const s of spikes) {
      const g = Math.acos(clampNum(dot(d, s.dir), -1, 1));
      if (g < s.th0) r += s.cusp ? s.h * Math.pow(Math.min(1, Math.log(s.th0 / Math.max(g, 1e-12)) / hornLog), 1.5) : s.h * Math.pow(1 - g / s.th0, 1.5);
    }
    for (const k of necks) { const g = Math.acos(clampNum(dot(d, k.dir), -1, 1)); if (g < k.prof.foot) r = k.prof.at(g); }
    return r;
  };
}

// ---- ** : the tube ---------------------------------------------------------------------------------------------------

/**
 * The tube: both are cylinders, and The Folding's stands upright on the page (STAND_TURN). A point keeps its
 * direction from the axis and its share of the length: the tube only changes its proportions.
 */
function tubePlan(scene, pose) {
  const p = pose.pieces.length === 1 ? pose.pieces[0] : null, tb = p && p.tube, P = scene.fold && scene.fold.params;
  if (!tb || tb.variant !== 'annulus' || tb.style === 'funnel' || (tb.corners || []).length || (tb.corners2 || []).length) return null;
  if (!P || !P.roll || !P.center || !(P.radius > 0) || !(tb.waistR > 0) || !(tb.halfH > 0)) return null;
  // (The Folding's tube: a circle of P.radius about the line through P.center across the roll)
  const ax = [-P.roll[1], P.roll[0]];
  let lo = Infinity, hi = -Infinity;
  for (let v = 0; v < scene.n; v++) { const h = (scene.pos[3 * v] - P.center[0]) * ax[0] + (scene.pos[3 * v + 1] - P.center[1]) * ax[1]; if (h < lo) lo = h; if (h > hi) hi = h; }
  if (!(hi > lo)) return null;
  const mid = (lo + hi) / 2, half = (hi - lo) / 2;
  return {
    kind: 'tube',
    make(sim) {
      // (the axis in the world; the page's is the world's z)
      const o = sim.toWorld([P.center[0], P.center[1], P.center[2]]), a1 = sim.toWorld([P.center[0] + ax[0], P.center[1] + ax[1], P.center[2]]);
      const aw = unit3([a1[0] - o[0], a1[1] - o[1], a1[2] - o[2]]);
      if (Math.abs(aw[2]) < 0.999) return null;                               // (not upright: no motion)
      const up = aw[2] < 0 ? -1 : 1, W = [0, 0, 0];
      return (x, y, z, sd, out) => {
        sim.toWorld([x, y, z], W);
        const h = ((x - P.center[0]) * ax[0] + (y - P.center[1]) * ax[1] - mid) / half;
        let rx = W[0] - o[0], ry = W[1] - o[1];
        const l = Math.hypot(rx, ry);
        if (l > 1e-9) { rx /= l; ry /= l; } else { rx = 0; ry = 1; }
        out[0] = p.c[0] + tb.waistR * rx; out[1] = p.c[1] + tb.waistR * ry; out[2] = p.c[2] + up * h * tb.halfH;
        return out;
      };
    },
  };
}

// ---- *x : the Möbius band --------------------------------------------------------------------------------------------

/**
 * The band: The Folding's is (R + c cos al) (cos th n + sin th d) + c sin al z, al = chi th, about its middle, with
 * n across the strip and d along it; the page's is the same band with u for th, in its own frame. With the page's
 * twist (chi < 0) and n standing where the page's band lies flat (the turn below), the two differ by the tip of the
 * page's band and by their proportions alone.
 */
function bandPlan(scene, pose) {
  const p = pose.pieces.length === 1 ? pose.pieces[0] : null, tb = p && p.tube, P = scene.fold && scene.fold.params;
  if (!tb || tb.variant !== 'mobius' || !P || !P.along || !P.across || !P.center || !(P.ringRadius > 0) || !(P.halfWidth > 0)) return null;
  if (!(P.twist < 0)) return null;                                           // (the mirror image of the page's band)
  const n = P.across, d = P.along, C = P.center, chi = P.twist / 2, flare = !!(tb.flare && tb.flare[0]);
  const ct = Math.cos(MOBIUS_TILT), st = Math.sin(MOBIUS_TILT);
  return {
    kind: 'band',
    // (n, the way the band lies flat, to the world's +x, where the page's does. The Folding's x, y stand on U, V
    // turned by `turn`, and U is the world's -x: a direction at the angle a of The Folding's plane is seen at
    // a + turn, and the world's +x at pi)
    turn: Math.PI - Math.atan2(n[1], n[0]),
    make() {
      return (x, y, z, sd, out) => {
        const X = (x - C[0]) * n[0] + (y - C[1]) * n[1], Y = (x - C[0]) * d[0] + (y - C[1]) * d[1], Z = z - C[2];
        const th = Math.atan2(Y, X), al = chi * th, c = (Math.hypot(X, Y) - P.ringRadius) * Math.cos(al) + Z * Math.sin(al);
        const s = clampNum(c / P.halfWidth, -1.5, 1.5), w = s * tb.halfH * (flare ? 1 + MOBIUS_FLARE * s * s : 1);
        const thA = th / 2, rad = tb.waistR + w * Math.cos(thA), lx = rad * Math.cos(th), ly = rad * Math.sin(th), lz = w * Math.sin(thA);
        out[0] = p.c[0] + lx; out[1] = p.c[1] + ly * ct - lz * st; out[2] = p.c[2] + ly * st + lz * ct;
        return out;
      };
    },
  };
}

// ---- o : the ball with a handle --------------------------------------------------------------------------------------

/**
 * The ball with a handle is a torus whose way round the ring goes up the handle and back through the ball, and whose
 * way round the tube goes round the handle. On the ball, the circles round the tube are the circles of the pencil
 * that holds the two rims (each a circle about a point of the plane of the handle, none meeting another): from one
 * rim, widening to the great circle half-way, to the other rim. Each circle, on the ball and on the handle, is
 * measured from its side away from the hole toward the eye, as The Folding's ring is.
 *
 * A point of the ring takes the circle whose middle is seen from the ring's middle in the same direction, so the
 * circles' middles travel straight outward or inward and nothing slides round the ring.
 */
function handlePlan(scene, pose) {
  const ball = pose.pieces.length === 1 ? pose.pieces[0] : null, tubes = pose.tubes || [], P = scene.fold && scene.fold.params;
  if (!ball || ball.shape || tubes.length !== 1 || !P || !P.center || !(P.ringRadius > 0) || !(P.tubeRadius > 0)) return null;
  const ports = (ball.ends || []).filter((e) => e.kind === 'port');
  if (ports.length !== 2 || ball.ends.length !== 2) return null;
  const tb = tubes[0], path = tb.path, rho = tb.rho, reach = ballReach(ball);
  if (!reach || !path || path.length < 3 || !(rho > 0)) return null;
  const c0 = ball.c, Y = [0, 1, 0];
  // (the handle lies in the plane y = the ball's middle: the picture's plane at home)
  if (ports.some((e) => Math.abs(e.dir[1]) > 1e-6) || path.some((q) => Math.abs(q[1] - c0[1]) > 1e-6)) return null;
  // the path from port A to port B
  const near = (q, e) => Math.hypot(q[0] - e.rimC[0], q[1] - e.rimC[1], q[2] - e.rimC[2]);
  const A = near(path[0], ports[0]) <= near(path[0], ports[1]) ? ports[0] : ports[1], B = A === ports[0] ? ports[1] : ports[0];
  const gr = Math.atan2(A.rimR, A.rimH);
  if (Math.abs(Math.atan2(B.rimR, B.rimH) - gr) > 1e-6 || Math.abs(A.rimR - rho) > 0.05 * rho) return null;
  // the frame of the plane: m between the two ports, ex from A's side to B's
  const sx = A.dir[0] + B.dir[0], sz = A.dir[2] + B.dir[2], dx = B.dir[0] - A.dir[0], dz = B.dir[2] - A.dir[2];
  const ls = Math.hypot(sx, sz), ld = Math.hypot(dx, dz);
  if (!(ls > 1e-6) || !(ld > 1e-6)) return null;
  const m = [sx / ls, 0, sz / ls], ex = [dx / ld, 0, dz / ld], delta = Math.atan2(ld / 2, ls / 2);
  if (!(delta > gr + 1e-3)) return null;
  // the pencil: its two limit points at the angles -+alpha from m, tan(alpha / 2) = k
  const zin = Math.tan((delta - gr) / 2), k = Math.sqrt(Math.tan((delta + gr) / 2) * zin), s0 = Math.log((k + zin) / (k - zin));
  const W3 = [0, 0, 0];
  /** The ball's circle at s (s0: B's rim; -s0: A's): the point at the angle f round it (0: away from the hole; pi/2: toward the eye). */
  const onBall = (s, f, out) => {
    const tin = 2 * Math.atan(k * Math.tanh(s / 2)), tout = 2 * Math.atan2(k * Math.cosh(s / 2), Math.sinh(s / 2));
    const tc = (tin + tout) / 2, g = (tout - tin) / 2, cg = Math.cos(g), sg = Math.sin(g), cf = Math.cos(f), sf = Math.sin(f);
    // (in the plane's frame: n = sin tc ex + cos tc m, e1 = cos tc ex - sin tc m)
    const a = cg * Math.sin(tc) + sg * cf * Math.cos(tc), b = cg * Math.cos(tc) - sg * cf * Math.sin(tc);
    W3[0] = a * ex[0] + b * m[0]; W3[1] = sg * sf; W3[2] = a * ex[2] + b * m[2];
    const r = reach(W3);
    out[0] = c0[0] + r * W3[0]; out[1] = c0[1] + r * W3[1]; out[2] = c0[2] + r * W3[2];
    return out;
  };
  // the handle: its line by arc length, from A's rim to B's
  const acc = [0];
  for (let i = 1; i < path.length; i++) acc.push(acc[i - 1] + Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1], path[i][2] - path[i - 1][2]));
  const total = acc[acc.length - 1];
  const fromA = near(path[0], A) <= near(path[path.length - 1], A);
  // (the line's direction at each of its points, as gl3.js's tube has it: out of the port at its first point, into the
  // other port at its last, and along its neighbours between)
  const first = fromA ? A : B, last = fromA ? B : A, nP = path.length;
  const dirAt = path.map((q, i) => (i === 0 ? unit3(first.dir) : i === nP - 1 ? unit3([-last.dir[0], -last.dir[1], -last.dir[2]]) : unit3([path[i + 1][0] - path[i - 1][0], path[i + 1][1] - path[i - 1][1], path[i + 1][2] - path[i - 1][2]])));
  const tan = [0, 0, 0], mid = [0, 0, 0];
  /** The handle's line at u (0: A's rim, 1: B's): its point (mid) and its direction from A to B (tan), in the world. */
  const onLine = (u) => {
    const s = (fromA ? u : 1 - u) * total, sg = fromA ? 1 : -1;
    let i = 1;
    while (i < acc.length - 1 && acc[i] < s) i++;
    const f = acc[i] > acc[i - 1] ? Math.max(0, Math.min(1, (s - acc[i - 1]) / (acc[i] - acc[i - 1]))) : 0, a = path[i - 1], b = path[i], ta = dirAt[i - 1], tb3 = dirAt[i];
    mid[0] = a[0] + (b[0] - a[0]) * f; mid[1] = a[1] + (b[1] - a[1]) * f; mid[2] = a[2] + (b[2] - a[2]) * f;
    const q = unit3([sg * (ta[0] + (tb3[0] - ta[0]) * f), 0, sg * (ta[2] + (tb3[2] - ta[2]) * f)]);
    tan[0] = q[0]; tan[1] = 0; tan[2] = q[2];
  };
  /** The handle's circle at u: the point at the angle f round it. Away from the hole is the line's direction turned a quarter, from ex toward m. */
  const onHandle = (u, f, out) => {
    onLine(u);
    const ta = tan[0] * ex[0] + tan[2] * ex[2], tb2 = tan[0] * m[0] + tan[2] * m[2];        // (in the plane's frame)
    const oa = -tb2, ob = ta, cf = Math.cos(f), sf = Math.sin(f);
    out[0] = mid[0] + rho * cf * (oa * ex[0] + ob * m[0]); out[1] = mid[1] + rho * sf; out[2] = mid[2] + rho * cf * (oa * ex[2] + ob * m[2]);
    return out;
  };
  return {
    kind: 'handle',
    /** Where the handle's waist is seen from: the seam round the tube opens there. (unfold.js works the turn out.) */
    waist: path[path.length >> 1].slice(),
    make(sim) {
      const Cw = sim.toWorld([P.center[0], P.center[1], P.center[2]]), Rr = sim.sc * P.ringRadius;
      const inPlane = (X) => [(X[0] - Cw[0]) * ex[0] + (X[2] - Cw[2]) * ex[2], (X[0] - Cw[0]) * m[0] + (X[2] - Cw[2]) * m[2]];
      // the way round: K steps of the handle from A to B, then K of the ball from B back to A; for each, the
      // direction its circle's middle is seen in from the ring's middle
      const K = 192, om = new Float64Array(2 * K + 1), q0 = [0, 0, 0], q1 = [0, 0, 0];
      const middle = (i) => {
        if (i <= K) { onLine(i / K); return inPlane(mid); }
        const s = s0 - ((i - K) / K) * 2 * s0;
        onBall(s, 0, q0); onBall(s, Math.PI, q1);
        return inPlane([(q0[0] + q1[0]) / 2, (q0[1] + q1[1]) / 2, (q0[2] + q1[2]) / 2]);
      };
      let way = 0;
      for (let i = 0; i <= 2 * K; i++) {
        const q = middle(i), a = Math.atan2(q[1], q[0]);
        if (i === 0) { om[0] = a; continue; }
        let d = a - om[i - 1];
        d -= TAU * Math.round(d / TAU);
        om[i] = om[i - 1] + d;
        if (i === 1) way = d < 0 ? -1 : 1;
        if (!(d * way > 0)) return null;                                      // (the ring's middle does not see the way round in order)
      }
      if (Math.abs(Math.abs(om[2 * K] - om[0]) - TAU) > 1e-3) return null;
      const W = [0, 0, 0];
      return (x, y, z, sd, out) => {
        sim.toWorld([x, y, z], W);
        const q = inPlane(W), rr = Math.hypot(q[0], q[1]), f = Math.atan2(W[1] - Cw[1], rr - Rr);
        // (the ring's angle, brought into the table's span)
        let a = Math.atan2(q[1], q[0]) - om[0];
        a = way > 0 ? a - TAU * Math.floor(a / TAU) : a - TAU * Math.ceil(a / TAU);
        a += om[0];
        let lo = 0, hi = 2 * K;
        while (hi - lo > 1) { const mi = (lo + hi) >> 1; if ((om[mi] - a) * way <= 0) lo = mi; else hi = mi; }
        const dd = om[hi] - om[lo], g = lo + (Math.abs(dd) > 1e-12 ? (a - om[lo]) / dd : 0);
        if (g <= K) return onHandle(g / K, f, out);
        return onBall(s0 - ((g - K) / K) * 2 * s0, f, out);
      };
    },
  };
}

// ---- 22* : the ball with two cone points and a mirror's neck ------------------------------------------------------------

/**
 * The pouch: two leaves over one rectangle, joined along three sides (the crease, the seam, and the side folded on
 * itself between the two cone points) and open along the fourth, the mirror. On the ball the leaf toward the eye is
 * the half toward the eye less the mouth of the neck, the other leaf the other half; their common rim is the great
 * circle in the picture's plane: from the mouth round to one spike (the crease), on through the point behind the
 * neck to the other spike (the side between the cone points), and back to the mouth (the seam). A point of a leaf
 * is as far along the line from the leaf's middle to its rim as its start is from the half's pole to that rim's
 * place on the ball.
 */
function pouchPlan(scene, pose, feats) {
  const ball = pose.pieces.length === 1 ? pose.pieces[0] : null;
  if (!ball || ball.shape || (pose.tubes || []).length || scene.group.fold !== 'hinge') return null;
  const ends = ball.ends || [], spikes = ends.filter((e) => e.kind === 'spike' && !e.cusp), necks = ends.filter((e) => e.kind === 'mirror' || e.kind === 'neck');
  if (ends.length !== 3 || spikes.length !== 2 || necks.length !== 1) return null;
  const neck = necks[0], reach = ballReach(ball);
  if (!reach || ends.some((e) => Math.abs(e.dir[1]) > 1e-6)) return null;
  // the folded sheet: a rectangle, the mirror along one side, the crease along a side next to it
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (let v = 0; v < scene.n; v++) { const x = scene.pos[3 * v], y = scene.pos[3 * v + 1]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  const eps = 1e-4 * Math.max(x1 - x0, y1 - y0);
  if (!(x1 - x0 > 100 * eps) || !(y1 - y0 > 100 * eps)) return null;
  const mirror = scene.edges.filter((e) => e.mirror), crease = scene.creases;
  if (mirror.length !== 1 || crease.length !== 1) return null;
  /** The side of the rectangle that every point of a line lies on: 'x0' | 'x1' | 'y0' | 'y1' | null. */
  const sideOf = (arr) => {
    const on = { x0: true, x1: true, y0: true, y1: true };
    for (let k = 0; k < arr.length; k += 3) {
      if (Math.abs(arr[k] - x0) > eps) on.x0 = false;
      if (Math.abs(arr[k] - x1) > eps) on.x1 = false;
      if (Math.abs(arr[k + 1] - y0) > eps) on.y0 = false;
      if (Math.abs(arr[k + 1] - y1) > eps) on.y1 = false;
    }
    const got = Object.keys(on).filter((s) => on[s]);
    return got.length === 1 ? got[0] : null;
  };
  const mouthSide = sideOf(mirror[0].out), creaseSide = sideOf(crease[0].out);
  if (!mouthSide || !creaseSide || mouthSide[0] === creaseSide[0]) return null;
  // p: 0 on the crease, 1 on the seam; q: 0 on the mouth, 1 on the side between the cone points
  const alongX = creaseSide[0] === 'x';
  const pOf = alongX ? (x) => (creaseSide === 'x0' ? (x - x0) / (x1 - x0) : (x1 - x) / (x1 - x0)) : (x, y) => (creaseSide === 'y0' ? (y - y0) / (y1 - y0) : (y1 - y) / (y1 - y0));
  const qOf = alongX ? (x, y) => (mouthSide === 'y0' ? (y - y0) / (y1 - y0) : (y1 - y) / (y1 - y0)) : (x) => (mouthSide === 'x0' ? (x - x0) / (x1 - x0) : (x1 - x) / (x1 - x0));
  // the two cone points: one where the crease ends, one where the seam ends
  const seen = new Map();
  for (const c of scene.cones) if (!seen.has(c.cls)) seen.set(c.cls, c);
  const cones = [...seen.values()];
  if (cones.length !== 2 || cones.some((c) => c.onMirror)) return null;
  const at = (c) => [pOf(c.p[0], c.p[1]), qOf(c.p[0], c.p[1])];
  const cc = cones.find((c) => { const a = at(c); return Math.abs(a[0]) < 1e-3 && Math.abs(a[1] - 1) < 1e-3; });
  const cs = cones.find((c) => { const a = at(c); return Math.abs(a[0] - 1) < 1e-3 && Math.abs(a[1] - 1) < 1e-3; });
  if (!cc || !cs || cc === cs) return null;
  // which way round the leaf goes, seen from the eye (The Folding's z is toward the eye): the turn from the way p
  // grows to the way q grows, +1 counter-clockwise
  const turnWay = alongX
    ? (creaseSide === 'x0' ? 1 : -1) * (mouthSide === 'y0' ? 1 : -1)
    : -(creaseSide === 'y0' ? 1 : -1) * (mouthSide === 'x0' ? 1 : -1);
  // on the ball: en the neck's axis, ep across it in the picture's plane, on the crease's side. On the half toward
  // the eye p grows against ep and q against en (from the mouth toward the pole): seen from the eye that turn is
  // (ep x en) . Y, which is to be the leaf's own, or the leaf would have to pass through itself on its way.
  const en = neck.dir, ep = [turnWay * -en[2], 0, turnWay * en[0]];
  const psiOf = (d) => Math.atan2(dot(d, ep), dot(d, en));
  const psi = spikes.map((e) => psiOf(e.dir));
  const ic = psi[0] > 0 ? 0 : 1, is = 1 - ic;
  if (!(psi[ic] > 0) || !(psi[is] < 0)) return null;                         // (both spikes on one side of the neck)
  const prof = neckProfile(ball.R, neck), gm = prof.rim, psiC = psi[ic], psiS = psi[is];
  if (!(psiC > gm + 1e-3) || !(-psiS > gm + 1e-3)) return null;
  const match = new Map();
  if (Number.isInteger(spikes[ic].f)) match.set(cc.cls, spikes[ic].f);
  if (Number.isInteger(spikes[is].f)) match.set(cs.cls, spikes[is].f);
  const c0 = ball.c, B = [0, 0, 0], D = [0, 0, 0];
  /** The rim's place on the ball for the rectangle's rim point (p, q), on the leaf sd. */
  const rimAt = (p, q, side, sd) => {
    if (side === 3) {                                                       // the mouth: the half of the neck's rim on this leaf's side
      const f = Math.PI * p, cg = Math.cos(gm), sg = Math.sin(gm);
      B[0] = cg * en[0] + sg * Math.cos(f) * ep[0]; B[1] = sd * sg * Math.sin(f); B[2] = cg * en[2] + sg * Math.cos(f) * ep[2];
      return;
    }
    const a = side === 0 ? gm + q * (psiC - gm) : side === 2 ? -gm + q * (psiS + gm) : psiC + p * (TAU + psiS - psiC);
    B[0] = Math.cos(a) * en[0] + Math.sin(a) * ep[0]; B[1] = 0; B[2] = Math.cos(a) * en[2] + Math.sin(a) * ep[2];
  };
  return {
    kind: 'pouch', match,
    /** The pouch's marks and where the figure has them, for the turn: [fold x, fold y] -> world point. */
    marks: [
      { a: [cc.p[0], cc.p[1]], b: spikes[ic].tip },
      { a: [cs.p[0], cs.p[1]], b: spikes[is].tip },
      { a: alongX ? [(x0 + x1) / 2, mouthSide === 'y0' ? y0 : y1] : [mouthSide === 'x0' ? x0 : x1, (y0 + y1) / 2], b: neck.rimC },
    ],
    make() {
      return (x, y, z, sd, out) => {
        const p = clampNum(pOf(x, y), 0, 1), q = clampNum(qOf(x, y), 0, 1), dx = p - 0.5, dy = q - 0.5, ax = Math.abs(dx), ay = Math.abs(dy);
        const u = Math.min(1, 2 * Math.max(ax, ay)), s = sd < 0 ? -1 : 1;
        if (u < 1e-9) { const r = reach([0, s, 0]); out[0] = c0[0]; out[1] = c0[1] + s * r; out[2] = c0[2]; return out; }
        if (ay >= ax) rimAt(0.5 + dx / (2 * ay), dy < 0 ? 0 : 1, dy < 0 ? 3 : 1, s); else rimAt(dx < 0 ? 0 : 1, 0.5 + dy / (2 * ax), dx < 0 ? 0 : 2, s);
        // (from the pole of this leaf's half, [0, s, 0], along the great circle to the rim's place: u of the way)
        const om = Math.acos(clampNum(s * B[1], -1, 1)), so = Math.sin(om);
        const k0 = so > 1e-9 ? Math.sin((1 - u) * om) / so : 1 - u, k1 = so > 1e-9 ? Math.sin(u * om) / so : u;
        D[0] = k1 * B[0]; D[1] = k0 * s + k1 * B[1]; D[2] = k1 * B[2];
        const l = Math.hypot(D[0], D[1], D[2]) || 1; D[0] /= l; D[1] /= l; D[2] /= l;
        const r = reach(D);
        out[0] = c0[0] + r * D[0]; out[1] = c0[1] + r * D[1]; out[2] = c0[2] + r * D[2];
        return out;
      };
    },
  };
}

// ---- 22× : a ball with two spikes and a pinched cap -------------------------------------------------------------------

/**
 * His note of Fri 11 Dec, 18:27, on the first moments of 22×.
 * Both figures have a line of self-intersection. On The Folding's closed Pocket it runs along y, with
 * x = z = 0 in the normalised coordinates of folds/crosscap.js. The ends x = ±1, y = 1 are the cones.
 * Use the direction around that line as longitude about the cap, and measure latitude from a point
 * between the cleft and the edge joining the two cones. This keeps the sheet on the corresponding side
 * of the ball throughout the motion. The two pinches and both cone points have the same start as on
 * the Surface, and the two lips of the Pocket meet along exactly the cap's double line.
 */
function crosscapPlan(scene, pose) {
  const ball = pose.pieces.length === 1 ? pose.pieces[0] : null;
  const fold = scene.fold.homeFold || scene.fold, f = fold.frame, map = fold.finalMap;
  if (!ball || !ball.ends || ball.ends.length !== 3 || !f || !map || map.design !== 'cleft') return null;
  const cap = ball.ends.find((e) => e.kind === 'cross'), spikes = ball.ends.filter((e) => e.kind === 'spike' && !e.cusp);
  if (!cap || !cap.front || spikes.length !== 2 || Math.abs(cap.dir[1]) > 1e-6 || cap.front[1] < 0.99999) return null;
  const axis = cap.dir, across = [axis[2], 0, -axis[0]], along = spikes.map((e) => dot(e.dir, across));
  if (along[0] * along[1] >= 0 || spikes.some((e) => Math.abs(e.dir[1]) > 1e-6 || dot(e.dir, axis) >= 0)) return null;
  const right = along[0] > 0 ? spikes[0] : spikes[1], left = right === spikes[0] ? spikes[1] : spikes[0];
  const tilt = (e) => -Math.abs(dot(e.dir, across)) / dot(e.dir, axis);
  const kRight = tilt(right), kLeft = tilt(left);
  const match = new Map(scene.cones.map((c) => [c.cls, (c.p[0] < f.xc ? left : right).f]));
  const reach = ballReach({ R: ball.R, ends: spikes }), atCap = crosscapPoint(ball, cap);
  return {
    kind: 'crosscap', match,
    make() {
      return (x, y, z, sd, out) => {
        const X = (x - f.xc) / f.hx, Y = (y - f.yc) / f.hy, Z = z / (f.hz * map.gamma);
        const r = Math.hypot(X, Z);
        if (r < 1e-6 && Y < 0.5 * (1 + map.mu)) {
          // On the pinched line longitude is lost. Y / mu is the square of its cosine.
          return atCap(0, Math.acos(Math.sqrt(clampNum(Y / map.mu, 0, 1))), out);
        }
        const cs = r ? Z / r : 0, sn = r ? X / r : 1;
        // At this longitude the cleft begins at Y = mu cos². Choose the slope on each
        // side so that the ray through its cone (r = Y = 1) points along that spike.
        const mid = 0.5 * (1 + map.mu * cs * cs), slope = 0.5 * ((1 + sn) * kRight + (1 - sn) * kLeft);
        const a = Math.atan2(r * slope * (1 - mid), mid - Y);
        if (a < cap.thB) return atCap(Math.pow(a / cap.thB, 1 / CROSSCAP_ANGLE_POWER), Math.atan2(-sn, cs), out);
        const ca = Math.cos(a), sa = Math.sin(a);
        for (let i = 0; i < 3; i++) out[i] = ca * axis[i] + sa * (i === 1 ? cs : sn * across[i]);
        const rad = reach(out);
        for (let i = 0; i < 3; i++) out[i] = ball.c[i] + rad * out[i];
        return out;
      };
    },
  };
}

// ---- a ball with necks, of the hyperbolic plane: a mirror's rim or a funnel beside cone points and cusps -----------------

const wrapTau = (a) => { const r = a % TAU; return r < 0 ? r + TAU : r; };
const wrapPi = (a) => a - TAU * Math.round(a / TAU);
const smooth01 = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));

/**
 * A sphere with cone points, cusps, mirrors that have no corner, and funnels: 23∗, ∗∗∗, fff, 23f, 222f, 2f∗, ff∞.
 * His note of Fri 11 Dec 2026, 18:27, on 22×: "the initial transition is kind of clunky; I need to make sure the
 * transitions are nice at the very beginning." These went from the page's figure to the sheet by a fade of two shapes.
 *
 * On the page: one ball whose ends lie in the picture's plane, a spike for a cone point, a horn for a cusp, a neck
 * for a mirror (it ends in the rim) or for a funnel (past the rim it flares into a bell: figure.js, BELL). In The
 * Folding: the kaleidoscope's cell T twice over, a leaf toward the eye and a leaf behind, joined along T's glued
 * sides and open along each mirror or waist, a mouth; beyond a waist the sheet runs on in a collar
 * (hyperbolic/mesh.js, COLLAR).
 *
 * The leaf toward the eye starts on the half of the ball toward the eye, less the necks' mouths. T's rim goes once
 * round that half's: a glued side along the great circle in the picture's plane, from one end's place to the next (a
 * cone point at its spike's tip; a mouth's end where its neck's rim crosses that circle), a mouth along the half of
 * its neck's rim on the leaf's side, evenly, since a waist is a circle of the surface. A point of T keeps its
 * direction from T's middle, which says where on that rim its ray ends, and its share of the ray is its share of the
 * way from the half's pole to that place. A point of a collar keeps its place along the waist and its share of the
 * collar's width: the page's bell is such a collar's own shape (a surface of revolution of curvature -1), so the
 * bell only shortens. Near a cusp the needle goes by its width, as a pillow's does (unfold.js, placeOnFigure).
 *
 *   frame   { U, V, N, horn: { LOG, TOP, BLEND } }: the picture's plane and the horn's numbers, unfold.js's own
 */
function necksPlan(scene, pose, feats, frame) {
  const H = scene.hyp, O = H && H.O, K = O && O.K, mesh = H && H.mesh;
  const ball = pose.pieces.length === 1 ? pose.pieces[0] : null;
  if (!frame || !frame.horn || !K || !O.glued || !O.features || !mesh || !mesh.pieces || H.round || H.handle || !ball || ball.shape || (pose.tubes || []).length) return null;
  const { U, V, N, horn } = frame, ends = ball.ends || [], k = K.k, Rm = mesh.pieces[mesh.root].M;
  if (ends.length < 2 || ends.some((e) => !e.dir || Math.abs(dot(e.dir, N)) > 1e-6)) return null;
  // T as the closed sheet has it, on the root's cell: its sides' normals (into T), and the way to each corner from the
  // paper's middle, which is to be T's own (a corner at infinity: the rim's point)
  const nrm = K.normals.map((n) => apply(Rm, n));
  if (nrm.some((n) => !(form(ORIGIN, n) > 1e-6))) return null;
  const ideal = (i) => !!(K.ideal && K.ideal[i]);
  const corner = (i) => apply(Rm, ideal(i) ? K.xi[i] : K.verts[i]);
  const angV = [];
  for (let i = 0; i < k; i++) { const v = corner(i); angV.push(Math.atan2(v[1], v[0])); }
  let way = 0;
  for (let i = 0; i < k; i++) way += wrapPi(angV[(i + 1) % k] - angV[i]);
  if (Math.abs(Math.abs(way) - TAU) > 1e-6) return null;
  // the corners in their order round T, counter-clockwise, and the side from each to the next
  const bv = [], bs = [];
  for (let j = 0; j < k; j++) { const i = way > 0 ? j : k - 1 - j; bv.push(i); bs.push(way > 0 ? i : (i + k - 1) % k); }
  // T's ends, in that order: a cone point or a cusp at a corner, a mouth along a side that is not glued
  const tEnds = [];
  for (let j = 0; j < k; j++) {
    const i = bv[j], f = O.features[i], s = bs[j];
    if (f) {
      if (f.kind !== 'cone') return null;                                     // (a mirror's corner: the page draws a plate or a crown, not a ball)
      tEnds.push({ type: f.ideal ? 'cusp' : 'spike', order: f.order, at: j, ang: angV[i], cls: i });
    }
    if (!O.glued[s]) {
      // (a mouth is one side between two glued ones, with ends that are points of the paper)
      if (!O.glued[bs[(j + k - 1) % k]] || !O.glued[bs[(j + 1) % k]] || ideal(i) || ideal(bv[(j + 1) % k])) return null;
      tEnds.push({ type: 'neck', flare: !!(O.opens && O.opens[s]), side: j, ang: Math.atan2(nrm[s][1] / nrm[s][2], nrm[s][0] / nrm[s][2]) });
    }
  }
  if (!tEnds.some((a) => a.type === 'neck')) return null;                     // (cone points alone: a pillow, which has its own motion)
  // the ball's ends, counter-clockwise for the eye
  const orderOf = (f) => (feats && feats[f] && Number.isFinite(feats[f].order) ? feats[f].order : 0);
  const bEnds = [];
  for (const e of ends) {
    const az = Math.atan2(dot(e.dir, V), dot(e.dir, U));
    if (e.kind === 'spike') bEnds.push({ type: e.cusp ? 'cusp' : 'spike', order: e.cusp ? Infinity : orderOf(e.f), az, e });
    else if (e.kind === 'mirror' && Number.isFinite(e.thB) && Number.isFinite(e.rimH) && Number.isFinite(e.rimR)) bEnds.push({ type: 'neck', flare: !!(e.flare && e.bell && e.bell.rings), az, e });
    else return null;
  }
  bEnds.sort((a, b) => a.az - b.az);
  const n = tEnds.length;
  if (n !== bEnds.length) return null;
  // like onto like, in the same order round: of the ways that fit, the one whose turn leaves the ends nearest
  const same = (a, b) => a.type === b.type && (a.type === 'neck' ? a.flare === b.flare : a.type === 'cusp' || a.order === b.order);
  let best = null;
  for (let r = 0; r < n; r++) {
    let S = 0, C = 0, ok = true;
    for (let j = 0; j < n && ok; j++) {
      const a = tEnds[j], b = bEnds[(j + r) % n];
      if (!same(a, b)) ok = false;
      else { S += Math.sin(b.az - a.ang); C += Math.cos(b.az - a.ang); }
    }
    if (!ok) continue;
    const turn = Math.atan2(S, C), err = n - Math.hypot(S, C);
    if (!best || err < best.err - 1e-9 || (Math.abs(err - best.err) <= 1e-9 && Math.abs(turn) < Math.abs(best.turn) - 1e-9)) best = { r, turn, err };
  }
  if (!best) return null;
  const match = new Map(), atCorner = new Map(), atSide = new Map();
  tEnds.forEach((a, j) => {
    a.to = bEnds[(j + best.r) % n];
    if (a.type === 'neck') { a.prof = neckProfile(ball.R, a.to.e); atSide.set(a.side, a); }
    else { atCorner.set(a.at, a); if (Number.isInteger(a.to.e.f)) match.set(a.cls, a.to.e.f); }
  });
  // where each corner of T stands on the great circle of the picture's plane: an end's own place, or where a neck's
  // rim crosses that circle, on the corner's side of the neck
  const azV = new Array(k);
  for (let j = 0; j < k; j++) {
    const a = atCorner.get(j), after = atSide.get(j), before = atSide.get((j + k - 1) % k);
    if (a) azV[j] = a.to.az;
    else if (after && !before) azV[j] = after.to.az - after.prof.rim;
    else if (before && !after) azV[j] = before.to.az + before.prof.rim;
    else return null;
  }
  const reach = ballReach(ball, horn.LOG);
  if (!reach) return null;
  const sides = [];
  let round = 0;
  for (let j = 0; j < k; j++) {
    const nn = nrm[bs[j]], mouth = atSide.get(j) || null;
    const sd = { n: nn, m: [nn[0] / nn[2], nn[1] / nn[2]], a0: angV[bv[j]], da: wrapTau(angV[bv[(j + 1) % k]] - angV[bv[j]]), mouth, az0: azV[j], daz: 0 };
    if (!(sd.da > 1e-9)) return null;
    if (mouth) {
      const e = mouth.to.e;
      sd.va = corner(bv[j]); sd.vb = corner(bv[(j + 1) % k]); sd.len = dist(sd.va, sd.vb);
      if (!(sd.len > 1e-9)) return null;
      sd.e = e; sd.ax = e.dir;
      sd.ey = [N[1] * e.dir[2] - N[2] * e.dir[1], N[2] * e.dir[0] - N[0] * e.dir[2], N[0] * e.dir[1] - N[1] * e.dir[0]];   // (across the neck, in the plane, counter-clockwise of its axis)
      sd.cg = Math.cos(mouth.prof.rim); sd.sg = Math.sin(mouth.prof.rim);
      sd.open = mouth.flare;
      if (mouth.flare) { const rings = e.bell.rings; sd.rings = rings; if (rings.length < 2) return null; }
      round += 2 * mouth.prof.rim;
    } else {
      sd.daz = wrapTau(azV[(j + 1) % k] - azV[j]);
      round += sd.daz;
    }
    sides.push(sd);
  }
  if (Math.abs(round - TAU) > 1e-6) return null;                              // (the ends do not stand in T's order round the ball)
  const cusps = (H.cusps || []).map((cu) => ({ cu, a: tEnds.find((x) => x.type === 'cusp' && x.cls === cu.cls) })).filter((x) => x.a && x.cu.mouth > 0);
  return {
    kind: 'necks', turn: best.turn, match,
    make(sim) {
      const c0 = ball.c, P = [0, 0, 0], B = [0, 0, 0], d = [0, 0, 0], db = [0, 0, 0];
      // (a cusp's horn: its axis, and across it in the figure's plane toward the needle's second side, as the place carries the paper's own direction)
      const horns = [];
      for (const { cu, a } of cusps) {
        const e = a.to.e, o0 = sim.toWorld([0, 0, 0]), o1 = sim.toWorld([cu.across[0], cu.across[1], 0]), wb = [o1[0] - o0[0], o1[1] - o0[1], o1[2] - o0[2]];
        const kA = dot(wb, e.dir), b = [wb[0] - kA * e.dir[0], wb[1] - kA * e.dir[1], wb[2] - kA * e.dir[2]], lb = Math.hypot(b[0], b[1], b[2]);
        if (lb > 1e-9) horns.push({ n1: cu.n1, n2: cu.n2, mouth: cu.mouth, A: e.dir, B: [b[0] / lb, b[1] / lb, b[2] / lb], th0: e.th0 });
      }
      /** A mouth's share at a point of its side: 0 at the side's first corner, 1 at its second, by the way along it. */
      const along = (sd, q) => { const a = dist(sd.va, q), b = dist(sd.vb, q); return a <= sd.len && b <= sd.len ? a / sd.len : a < b ? 0 : 1; };
      return (x, y, z, side, out) => {
        const s = side < 0 ? -1 : 1;
        // the paper's point under this point of the ball's picture (hyperbolic/fold.js: the puff lifts a point off the paper at right angles)
        const r2 = x * x + y * y + z * z, f = r2 < 1 ? 1 / (1 - r2) : 0, Q0 = 2 * x * f, Q1 = 2 * y * f, Q2 = (1 + r2) * f, l = Math.sqrt(Math.max(1e-300, Q2 * Q2 - Q0 * Q0 - Q1 * Q1));
        P[0] = Q0 / l; P[1] = Q1 / l; P[2] = Q2 / l;
        // beyond a waist: the collar, on the bell
        let col = null, deep = -1e-7;
        for (const sd of sides) { if (!sd.open) continue; const v = form(P, sd.n); if (v < deep) { deep = v; col = sd; } }
        if (col) {
          const e = col.e, rings = col.rings, last = rings.length - 1, tau = along(col, footOn(col.n, P));
          const q = clampNum(Math.asinh(-deep) / COLLAR, 0, 1) * last, i0 = Math.min(last - 1, Math.floor(q)), fr = q - i0;
          const A = rings[i0].A + (rings[i0 + 1].A - rings[i0].A) * fr, Bq = rings[i0].B + (rings[i0 + 1].B - rings[i0].B) * fr;
          const cs = -Math.cos(Math.PI * tau), sn = Math.sin(Math.PI * tau) * s, h = e.rimH + e.rimR * A, w = e.rimR * Bq;
          for (let i = 0; i < 3; i++) out[i] = c0[i] + col.ax[i] * h + w * (cs * col.ey[i] + sn * N[i]);
          return out;
        }
        // in T: the side its ray ends on, and where. (A ray through a corner belongs to either of the corner's sides:
        // the side whose span of directions it is in, or is nearest to, and there at the corner.)
        const th = Math.atan2(P[1], P[0]), re = Math.hypot(P[0], P[1]) / (1 + P[2]);
        let sd = sides[0], dth = 0, slack = Infinity;
        for (let j = 0; j < k && slack > 0; j++) {
          const q = wrapTau(th - sides[j].a0), da = sides[j].da, over = q <= da ? 0 : Math.min(q - da, TAU - q);
          if (over < slack) { slack = over; sd = sides[j]; dth = q <= da ? q : q - da < TAU - q ? da : 0; }
        }
        const ct = Math.cos(sd.a0 + dth), st = Math.sin(sd.a0 + dth), em = ct * sd.m[0] + st * sd.m[1], Re = em > 1 ? em - Math.sqrt(em * em - 1) : 1;
        const u = re > 1e-12 ? Math.min(1, re / Re) : 0;
        if (sd.mouth) {
          const tau = along(sd, fromDisc(Re * ct, Re * st, B)), cs = -Math.cos(Math.PI * tau), sn = Math.sin(Math.PI * tau) * s;
          for (let i = 0; i < 3; i++) db[i] = sd.cg * sd.ax[i] + sd.sg * (cs * sd.ey[i] + sn * N[i]);
        } else {
          const az = sd.az0 + (sd.daz * dth) / sd.da, ca = Math.cos(az), sa = Math.sin(az);
          for (let i = 0; i < 3; i++) db[i] = ca * U[i] + sa * V[i];
        }
        // from the half's pole toward that place, by the point's share of its ray
        const cw = clampNum(s * dot(db, N), -1, 1), om = u * Math.acos(cw), co = Math.cos(om), so = Math.sin(om);
        let ql = 0;
        for (let i = 0; i < 3; i++) { d[i] = db[i] - cw * s * N[i]; ql += d[i] * d[i]; }
        ql = Math.sqrt(ql) || 1;
        for (let i = 0; i < 3; i++) d[i] = co * s * N[i] + (so * d[i]) / ql;
        // near a cusp: by where the point is in the needle (unfold.js, the pillow's horns)
        for (const Hn of horns) {
          const a = Math.max(0, Q0 * Hn.n1[0] + Q1 * Hn.n1[1] - Q2 * Hn.n1[2]), b = Math.max(0, Q0 * Hn.n2[0] + Q1 * Hn.n2[1] - Q2 * Hn.n2[2]);
          const t = f > 0 ? (a + b) / Hn.mouth : 0;
          if (!(t < horn.BLEND)) continue;
          const mix = smooth01((horn.BLEND - t) / (horn.BLEND - 1)), w = a + b > 1e-300 ? a / (a + b) : 0.5;
          const g = Hn.th0 * Math.max(horn.TOP, Math.min(1, t)), cg = Math.cos(g), sg = Math.sin(g), cq = -Math.cos(Math.PI * w), sq = Math.sin(Math.PI * w) * s;
          for (let i = 0; i < 3; i++) d[i] = (1 - mix) * d[i] + mix * (cg * Hn.A[i] + sg * (cq * Hn.B[i] + sq * N[i]));
          const dl = Math.hypot(d[0], d[1], d[2]) || 1;
          d[0] /= dl; d[1] /= dl; d[2] /= dl;
        }
        const r = reach(d);
        for (let i = 0; i < 3; i++) out[i] = c0[i] + r * d[i];
        return out;
      };
    },
  };
}

/**
 * The plan of the first leg's motion for a flat surface that rolls shut, keeps a mouth or has a cross-cap, and for a
 * ball with necks of the hyperbolic plane.
 *   scene  unfold.js's scene, mapped closed (t = 1);   pose, feats   the page's figure
 *   frame  the picture's plane and the horn's numbers (necksPlan); without it a hyperbolic scene has no plan
 */
export function leadPlan(scene, pose, feats, frame = null) {
  if (!scene || !scene.group || !pose || !pose.pieces) return null;
  const fold = scene.group.fold;
  if (scene.hyp) {
    try { return fold === 'hinge' ? necksPlan(scene, pose, feats, frame) : null; } catch { return null; }
  }
  try {
    if (fold === 'cylinder') return tubePlan(scene, pose);
    if (fold === 'mobius') return bandPlan(scene, pose);
    if (fold === 'torus') return handlePlan(scene, pose);
    if (fold === 'crosscap') return crosscapPlan(scene, pose);
    if (fold === 'hinge') return pouchPlan(scene, pose, feats);
  } catch { /* a figure this was not written for: no motion */ }
  return null;
}

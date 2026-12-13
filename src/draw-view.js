// draw-view.js — the Draw print on its canvas: what he drew, in every copy of the surface's piece (draw-model.js has
// what a drawing is, draw-motion.js where its moving things stand).
//
// A canvas of its own under the pattern's marks, as the Clocks have (clocks-view.js), and drawn the Clocks' way: the
// copies of the piece that the picture shows are walked from the copy under the middle (clocks.js, clockCopies), and
// each copy's part of the drawing is carried to the screen point by point through the pane's own chart (the Clocks'
// carrier), so that a stroke far out in the disc is the disc's picture of that stroke, and one on the globe the
// globe's. Thirteen charts, and nothing here knows which one is up.
//
// THE LAW, which is the Clocks' own: a copy of the value v under "Time + Color" shows a thing in the colour the
// assignment carries its colour to, as the home copy had it the part τ(v) of the period earlier. A part of a stroke,
// or a leg of a ball's way, that was folded in from another copy by a symmetry of the value w, counts as that copy's:
// the copy that draws it reads the value v·w⁻¹.
//
// What is drawn, by size: a copy whose reach on the screen is under a pixel and a half is not drawn; a stroke
// thinner than half a pixel is drawn half a pixel wide and fainter; a long stretch is laid as more than one, so
// that it bends as the chart bends it; a stretch the chart tears (a limb, a seam of Peirce's square) is left out.
//
// While the picture moves the pane takes this canvas's picture through its own shutter (disc.js, underPaint), as it
// takes the Clocks'; on a sphere the Clocks' shutter is used (clocks-shutter-gl.js). A thing that moves by itself
// is drawn as the frame saw it: a ball as the stretch it flew in the frame, a fast wheel's spoke as the wedge it
// swept, each as much fainter as it is longer.

import { apply3, mul3, invIso } from './tc-group.js';
import { tcGroup, tcLocate, tcViewInto } from './tc-kernel.js';
import { buildClocks, clockCopies } from './clocks.js';
import { carrier, clockInk, peirceOf } from './clocks-view.js';
import { createClocksShutter } from './clocks-shutter-gl.js';
import { peirceVisibleTiles, PEIRCE_TILE } from './sphere-chart.js';
import { exposureSpan } from './chain-gl-geom.js';
import { softEnd } from './exposure.js';
import { fixPoint, dist, step, turned, midPoint, alongFlight } from './draw-geom.js';
import { DRAW_PERIOD, copyTime, wheelTurn, cannonWay, ballsAt, ringsAt, strokeWay, beadsAt, alongStroke } from './draw-motion.js';
import { reachFrom, reachOf } from './draw-model.js';

export const DRAW_MOST = 1400;          // copies drawn at most
const LEAST_PX = 1.5;                   // a copy whose reach is smaller than this is not drawn
const THIN_PX = 0.5;                    // a stroke thinner than this is drawn this wide, and fainter
const SUB_PX = 14;                      // a stretch longer than this on the screen is laid as two, where the chart bends
const WALK_PAD = 90;
const TAU = 2 * Math.PI;
const WAY_PX = 1.25;                    // how wide a cannon's way is drawn, and the ring round the thing that is chosen
const onH = (q) => [q[0], q[1], Math.sqrt(1 + q[0] * q[0] + q[1] * q[1])];
const css = (c) => `rgb(${Math.round(255 * c[0])},${Math.round(255 * c[1])},${Math.round(255 * c[2])})`;

/** The colour an ink is drawn in by a copy that reads the value `src`: css text. `tc`: { n, vals } or null. */
export function inkCss(ink, tc, src, dark = true) {
  if (ink[0] === '#') return ink;
  const c = ink.charCodeAt(1) - 48, n = tc && tc.n > 1 ? tc.n : 0;
  const k = n ? tc.vals[src].p[c % n] : c;
  const rgb = clockInk(Math.max(n, 8), k);
  // (by day the inks are taken a little darker, to stand on a light ground)
  return css(dark ? rgb : rgb.map((x) => 0.82 * x));
}

export function createDrawView(deps) {
  const canvas = deps.canvas;
  const none = {
    setOn() {}, sync() {}, seek() {}, pause() {}, pausedAt: () => null, paintInto: () => false, isOn: () => false, shuttered: () => 0, shutterPasses: () => 0,
    shutterSteps: () => 0, exposedMarks: () => false, ground: () => '', state: () => ({ on: false }), frame: () => null, setLive() {}, touch() {}, time: () => 0,
  };
  if (!canvas || typeof canvas.getContext !== 'function') return none;
  const ctx = canvas.getContext('2d');
  let on = false, raf = 0, t0 = 0, held = null;
  let set = null, setFor = null, setTc = null, copies = [], copiesKey = '', last = { copies: 0, drawn: 0, prims: 0, balls: 0, ms: 0 };
  const neighbourhood = {};
  let baked = 0, bakedNow = false, own = false, ownTaps = 0, ownSteps = 1, ownMarks = false, why = '';
  let shutTravelPx = 0, shutAt = -Infinity;
  // (what is under the hand, drawn over the rest: { parts, style } a stroke being drawn; { items } things being stood
  // or moved, folded; { ways } cannons whose way is shown; { hide } ids of the drawing's things not to draw meanwhile)
  let live = null;
  let stillCv = null, stillKey = '', shownKey = '';
  let reachKey = '', reach = 0;
  const shutter = createClocksShutter(canvas);
  let srcCv = null, lastDrawAt = -Infinity, synced = false, prevT = null;
  const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
  const clock = () => (typeof document !== 'undefined' && document.timeline && typeof document.timeline.currentTime === 'number' ? document.timeline.currentTime : now());
  const time = () => (held !== null ? held : (clock() - t0) / 1000);
  function holdAt(t) {
    if (t != null) held = Number(t) || 0;
    else if (held !== null) { t0 = clock() - held * 1000; held = null; }
  }
  const grounds = {};
  function groundBehind(dark) {
    const k = dark ? 'd' : 'l';
    if (grounds[k] === undefined) {
      let c = '';
      if (typeof getComputedStyle === 'function') {
        for (let el = canvas.parentElement; el && !c; el = el.parentElement) {
          const b = getComputedStyle(el).backgroundColor;
          if (b && b !== 'transparent' && !/rgba\([^)]*,\s*0\)$/.test(b)) c = b;
        }
      }
      grounds[k] = c;
    }
    return grounds[k];
  }
  function paneSize() {
    const disc = deps.getDisc(), rect = disc && disc.rect();
    return rect ? { W: Math.round(rect.width), H: Math.round(rect.height) } : { W: 0, H: 0 };
  }

  /** The picture's frame against the piece's, as the Clocks have it: { toPicM, toPieceM }. */
  function frames(m, base, tc) {
    if (m.kind === 'H') {
      const T = tc ? tcViewInto(tc, deps.rawToPiece(m, base)) : deps.foldedToPiece(m, base);
      if (!T) return null;
      return { toPicM: invIso('H', T), toPieceM: T };
    }
    const V = m.st.view;
    return { toPicM: V, toPieceM: invIso(m.kind === 'S' ? 'S' : 'E', V) };
  }

  /** The piece, the assignment and the frames as they are now (no walk): null where the print has nothing to stand on. */
  function ground() {
    const m = deps.getModel(), disc = deps.getDisc();
    if (!m || !disc || m.kind === 'B') return null;
    const base = deps.getBase();
    if (!base || base.kind !== m.kind) return null;
    const grp = tcGroup(base);
    if (!grp) return null;
    const plan = deps.getPlan(m, base), tc = plan && plan.tc ? plan.tc : null;
    if (!set || setFor !== base || setTc !== tc) {
      const flat = base.kind === 'E' && !base.rosette ? { e1: base.e1, e2: base.e2, inv: base.inv, frieze: !!base.frieze, stripHalf: base.stripHalf || 0, scrollAngle: base.scrollAngle } : null;
      set = buildClocks(grp, tc, flat, !!(base.rosette || base.hasFunnel)); setFor = base; setTc = tc; copiesKey = '';
      stillKey = ''; shownKey = '';
      if (set && deps.onSet) deps.onSet();
    }
    if (!set) return null;
    const F = frames(m, base, tc);
    if (!F) return null;
    return { m, disc, base, tc, F };
  }

  /** What the hand and the drawing's keeper are told of the piece: { kind, set, locate, sig, base, tc, loop }. */
  const lite = (gr) => ({
    kind: set.kind, set, locate, sig: gr.base.tcSig || '', base: gr.base, tc: set.on ? set.tc : null, loop: !!(gr.tc && gr.tc.m > 1),
  });
  const locate = (x) => tcLocate(set.tc, x);

  /**
   * Everything a frame is drawn from: { W, H, dark, kind, C (the carrier), T (the piece's frame to the picture),
   * copies: [{ PM, vi, px }], tc, N, mul, inv, loop, peirce, tiles }, or null.
   */
  function prepare(size = paneSize()) {
    const t1 = now(), { W, H } = size;
    last = { copies: 0, drawn: 0, prims: 0, balls: 0, ms: 0, problem: '' };
    if (!on || !(W > 2) || !(H > 2)) return null;
    const gr = ground();
    if (!gr) { last.problem = 'no piece'; return null; }
    const { disc, tc, F } = gr, kind = set.kind, dark = deps.dark ? !!deps.dark() : true;
    const C = carrier(disc, kind);
    if (!C) { last.problem = 'no chart'; return null; }
    const got = deps.getItems ? deps.getItems(lite(gr)) : null, items = got ? got.items : [], rev = got ? got.rev : -1;
    // (how far the drawing reaches from the place a copy is known by: a copy is as large as that, on the screen)
    const rk = rev + '|' + (live ? live.rev || 0 : 0);
    if (rk !== reachKey || reach === 0) {
      reachKey = rk;
      let far = Math.max(reachFrom(items, kind, set.q), set.room || 0, 1e-6);
      if (live && live.parts) for (const p of live.parts) for (let i = 0; i + 2 < p.pts.length; i += 3) far = Math.max(far, dist(kind, set.q, [p.pts[i], p.pts[i + 1], p.pts[i + 2]]) + (live.style ? live.style.w : 0));
      if (live && live.items) far = Math.max(far, reachFrom(live.items, kind, set.q));
      // (a copy's size is asked for as the walk goes, and the walk is kept: it is made anew when the reach grows,
      // or falls to under three quarters of what the walk was made for)
      if (far > reach || far < 0.75 * reach) { reach = far; copiesKey = ''; }
    }
    const projection = kind === 'H' && disc.chart === 'uhp' ? disc.uhpAngle : kind === 'E' && disc.euclidChart === 'riemann' ? disc.riemannView : kind === 'E' && disc.euclidChart === 'logpolar' ? disc.lpPanY : '';
    const peirce = C.peirce;
    const key = [W, H, disc.zoom || 1, disc.chart || '', disc.sphereChart || '', disc.euclidChart || '', projection, F.toPicM.map((x) => x.toFixed(5)).join(','), peirce ? peirce.ox.toFixed(4) + ',' + peirce.oy.toFixed(4) : ''].join('|');
    const T = F.toPicM, w3 = [0, 0, 0, 0];
    if (key !== copiesKey) {
      copiesKey = key;
      const taken = new Set(), limb = C.limb;
      // (the size a copy has on the screen, hyperbolic: what lies `reach` from its place is at most sinh(reach) of
      // the chart's own scale there away)
      const span = kind === 'H' ? Math.sinh(Math.min(reach, 6)) : reach;
      const wanted = (M, centre) => {
        if (kind === 'S') return 1;
        const st = C.put(T, centre, w3);
        if (!st) return 0;
        const sx = w3[0], sy = w3[1], px = span * w3[2];
        if (!(px >= LEAST_PX)) return 0;
        if (st === 2 && limb && !(w3[3] > -(1.2 * px) / limb.R - 0.02)) return 0;
        const pad = px + WALK_PAD + Math.min(1.5 * Math.max(W, H), 2 * (set.span || 0) * w3[2]);
        if (C.period) { if (!(sy > -pad && sy < H + pad)) return 0; } else if (!(sx > -pad && sx < W + pad && sy > -pad && sy < H + pad)) return 0;
        const spot = Math.round(sx * 2) * 65536 + Math.round(sy * 2);
        if (taken.has(spot)) return 0;
        taken.add(spot);
        return px;
      };
      let seed = null;
      if (kind !== 'S') {
        const mid = disc.toPoint(W / 2, H / 2);
        if (mid && mid.p) {
          const ref = fixPoint(kind, apply3(F.toPieceM, mid.p)), loc = tcLocate(set.tc, ref);
          seed = { M: loc.g, vi: loc.vi };
        }
      }
      const list = clockCopies(set, wanted, seed, DRAW_MOST, kind === 'H' ? neighbourhood : null);
      copies = new Array(list.length);
      for (let i = 0; i < list.length; i++) {
        const c = list[i], PM = mul3(T, c.M);
        let px = 1e9;
        if (kind !== 'S') { C.put(T, c.p, w3); px = span * w3[2]; }
        copies[i] = { PM, vi: c.vi, px };
      }
    }
    const N = set.N || 1, loop = !!(tc && tc.m > 1);
    const tiles = peirce ? peirceVisibleTiles(peirce, 3.2 * (PEIRCE_TILE / 2)) : null;
    last.copies = copies.length; last.ms = now() - t1;
    return { W, H, dark, kind, C, T, copies, tc: set.on ? set.tc : null, N, mul: set.mul, inv: set.tc.inv, loop, peirce, tiles, items, rev, toPieceM: F.toPieceM };
  }

  // ---- laying a run of points of the piece on the screen, through a copy -----------------------------------------
  // (one frame's scratch: the places of a run, how large things are there, and whether the chart shows them)
  let X = new Float32Array(4096), Y = new Float32Array(4096), S = new Float32Array(4096), OK = new Uint8Array(4096), nRun = 0;
  const grow = () => { const k = 2 * X.length, x = new Float32Array(k), y = new Float32Array(k), s = new Float32Array(k), o = new Uint8Array(k); x.set(X); y.set(Y); s.set(S); o.set(OK); X = x; Y = y; S = s; OK = o; };
  const o4 = [0, 0, 0, 0], q3 = [0, 0, 0], zb = [0, 0];
  let C = null, bend = true, peirceG = null;
  const push = (x, y, s, ok) => { if (nRun >= X.length) grow(); X[nRun] = x; Y[nRun] = y; S[nRun] = s; OK[nRun] = ok; nRun++; };
  /** The point x of the piece as the copy PM shows it, into the run. In Peirce's square: its place in the square's own plane. */
  function place(PM, x) {
    if (peirceG) {
      C.space(PM, x, q3);
      const st = C.put(PM, x, o4);
      peirceOf(q3, zb);
      push(zb[0], zb[1], st ? o4[2] : 0, st === 1 ? 1 : 0);
      return st === 1;
    }
    const st = C.put(PM, x, o4);
    push(o4[0], o4[1], o4[2], st === 1 ? 1 : 0);
    return st === 1;
  }
  /** The stretch from the point a (already in the run, its last) to b: b, and where the chart bends the stretch, points between. */
  function stretch(PM, kind, a, b, depth) {
    const i0 = nRun - 1, ax = X[i0], ay = Y[i0], aok = OK[i0];
    if (bend && depth < 4 && aok) {
      // (where b would stand, to see how long the stretch is on the screen)
      const st = C.put(PM, b, o4);
      if (st === 1 && !peirceG) {
        const d = Math.abs(o4[0] - ax) + Math.abs(o4[1] - ay);
        if (d > SUB_PX && d < 4000) {
          const mid = midPoint(kind, a, b);
          stretch(PM, kind, a, mid, depth + 1);
          stretch(PM, kind, mid, b, depth + 1);
          return;
        }
      }
    }
    place(PM, b);
  }
  /** A run of points [x, y, z, …] of the piece through the copy PM, every `stride`-th (and the last). */
  function layRun(PM, kind, pts, stride, closed) {
    nRun = 0;
    const n = pts.length / 3;
    let a = [pts[0], pts[1], pts[2]];
    place(PM, a);
    for (let i = stride; i < n + stride - 1; i += stride) {
      const j = i < n ? i : n - 1, b = [pts[3 * j], pts[3 * j + 1], pts[3 * j + 2]];
      stretch(PM, kind, a, b, 0);
      a = b;
      if (j === n - 1) break;
    }
    if (closed && n > 2) stretch(PM, kind, a, [pts[0], pts[1], pts[2]], 0);
  }

  // ---- the paths of a frame, kept apart by ink and by width ------------------------------------------------------
  const buckets = new Map();
  const bucket = (col, wStep, alpha, fill) => {
    const key = col + '|' + wStep + '|' + alpha + (fill ? 'f' : '');
    let b = buckets.get(key);
    if (!b) { b = { path: new Path2D(), col, w: wStep < -900 ? 0 : Math.pow(1.1, wStep), alpha: alpha / 16, fill, dash: false }; buckets.set(key, b); }
    return b;
  };
  function flush(g) {
    for (const b of buckets.values()) {
      g.globalAlpha = b.alpha;
      if (b.fill) { g.fillStyle = b.col; g.fill(b.path); } else { g.strokeStyle = b.col; g.lineWidth = b.w; g.stroke(b.path); }
    }
    buckets.clear();
    g.globalAlpha = 1;
  }
  /**
   * The run as it stands in X, Y, S, OK into the paths: a line of the width `w` (a length of the surface) in the
   * colour `col`, `alpha` strong (0 to 1). `ax`, `bx`, `ay`, `by`: where a place of the run goes on the screen (x to
   * ax x + bx: the whole of it for most charts; a tile of Peirce's square; a step of a chart that winds). `far`: a
   * stretch longer than this is torn by the chart.
   */
  function emitLine(col, w, alpha, ax, bx, ay, by, far, sScale = 1, fixedPx = 0) {
    let open = false, bkt = null, lastStep = 1e9;
    for (let i = 0; i < nRun; i++) {
      if (!OK[i]) { open = false; continue; }
      const x = ax * X[i] + bx, y = ay * Y[i] + by;
      if (open) {
        const px = ax * X[i - 1] + bx, py = ay * Y[i - 1] + by;
        if (Math.abs(x - px) + Math.abs(y - py) > far) open = false;
      }
      let wp = fixedPx > 0 ? fixedPx : w * S[i] * sScale, a = alpha;
      if (wp < THIN_PX) { a *= Math.max(0.12, wp / THIN_PX); wp = THIN_PX; }
      const stepW = Math.round(Math.log(wp) / 0.0953), aStep = Math.max(1, Math.round(16 * a));
      if (!open || stepW !== lastStep) {
        const nb = bucket(col, stepW, aStep, false);
        if (open) { bkt.path.lineTo(x, y); }
        nb.path.moveTo(open ? ax * X[i - 1] + bx : x, open ? ay * Y[i - 1] + by : y);
        if (open) nb.path.lineTo(x, y); else nb.path.lineTo(x + 0.01, y);
        bkt = nb; lastStep = stepW; open = true;
      } else bkt.path.lineTo(x, y);
    }
  }
  /** The same run as a filled shape (a wedge a spoke swept). */
  function emitFill(col, alpha, ax, bx, ay, by) {
    let any = 0;
    for (let i = 0; i < nRun; i++) if (OK[i]) any++;
    if (any < 3 || any < nRun) return;
    const b = bucket(col, -999, Math.max(1, Math.round(16 * alpha)), true);
    b.path.moveTo(ax * X[0] + bx, ay * Y[0] + by);
    for (let i = 1; i < nRun; i++) b.path.lineTo(ax * X[i] + bx, ay * Y[i] + by);
    // (no closePath: a fill closes each figure by itself, and in Chrome closePath on a path that already holds
    // thousands of figures costs by the whole path's length: LESSONS.md, section 5)
  }
  /** A round dot at the run's first place, `r` (a length of the surface) in radius; with a second place in the run, the stretch between as the frame saw it. */
  function emitDot(col, r, alpha, ax, bx, ay, by, far, sScale = 1) {
    if (!OK[0]) return;
    const x = ax * X[0] + bx, y = ay * Y[0] + by, rp = Math.max(0.6, r * S[0] * sScale);
    if (nRun > 1 && OK[1]) {
      const px = ax * X[1] + bx, py = ay * Y[1] + by, d = Math.hypot(x - px, y - py);
      if (d > 0.75 && d < far) {
        // (a ball that flew d pixels in the frame: the stretch it covered, as much fainter as it is longer than the ball)
        const a = alpha * ((Math.PI * rp) / (Math.PI * rp + 2 * d));
        const b = bucket(col, Math.round(Math.log(2 * rp) / 0.0953), Math.max(1, Math.round(16 * Math.max(a, 0.08))), false);
        b.path.moveTo(px, py); b.path.lineTo(x, y);
        return 1;
      }
    }
    const b = bucket(col, -999, Math.max(1, Math.round(16 * alpha)), true);
    b.path.moveTo(x + rp, y); b.path.arc(x, y, rp, 0, TAU);
    return 1;
  }
  /** Whatever is in the run, wherever the chart shows it: once, or once in every tile, or at every step of a chart that winds. */
  function everywhere(pr, f) {
    if (pr.peirce) {
      const G = pr.peirce, far = 0.3 * G.S * PEIRCE_TILE;
      for (const tl of pr.tiles) {
        const sg = tl.even ? 1 : -1;
        f(sg * G.S, G.cx + G.S * (tl.m * PEIRCE_TILE + G.ox), -sg * G.S, G.cy - G.S * (tl.n * PEIRCE_TILE + G.oy), far, 1);
      }
      return;
    }
    const far = pr.C.rigid ? 1e9 : 0.45 * Math.max(pr.W, pr.H) + 60;
    if (pr.C.period) {
      let lo = Infinity, hi = -Infinity;
      for (let i = 0; i < nRun; i++) if (OK[i]) { if (X[i] < lo) lo = X[i]; if (X[i] > hi) hi = X[i]; }
      if (!(hi >= lo)) return;
      const P = pr.C.period, k0 = Math.ceil((-40 - hi) / P), k1 = Math.floor((pr.W + 40 - lo) / P);
      for (let k = k0; k <= k1 && k - k0 < 24; k++) f(1, k * P, 1, 0, far, 1);
      return;
    }
    f(1, 0, 1, 0, far, 1);
  }

  // ---- what a frame draws ----------------------------------------------------------------------------------------
  const ways = new WeakMap(), sways = new WeakMap(), rims = new WeakMap();
  const wayOf = (el) => { let w = ways.get(el); if (!w || w.set !== set) { w = { set, way: cannonWay(set, el, DRAW_PERIOD) }; ways.set(el, w); } return w.way; };
  const strokeWayOf = (st) => { let w = sways.get(st); if (!w) { w = strokeWay(set.kind, st); sways.set(st, w); } return w; };
  const circle = (kind, q, dir, r, K) => { const out = new Array(3 * K); for (let i = 0; i < K; i++) { const p = step(kind, q, turned(kind, q, dir, (TAU * i) / K), r); out[3 * i] = p[0]; out[3 * i + 1] = p[1]; out[3 * i + 2] = p[2]; } return out; };
  const rimOf = (el, kind) => { let r = rims.get(el); if (!r) { r = circle(kind, el.q, el.dir, el.r, 40); rims.set(el, r); } return r; };
  const strideFor = (pts, px, reachHere) => {
    // (a small copy is drawn with fewer of a run's points: about one every two pixels)
    const n = pts.length / 3;
    if (n <= 3 || px > 200) return 1;
    const per = (px / Math.max(1e-9, reachHere)) * 0.02;        // (pixels to a fiftieth of a length: a guess of a stretch's size)
    return Math.max(1, Math.min(Math.floor(n / 3), Math.floor(2 / Math.max(per, 1e-6))));
  };
  /** Whether a frame has anything that is not the same from one frame to the next while the picture stands. */
  const moves = (pr) => !!live || !!(deps.getPicked && deps.getPicked()) || pr.items.some((it) => it.type !== 'stroke' || it.beads > 0);

  /**
   * One frame into the canvas g (its transform set for css pixels): the strokes, then the moving things, in every
   * copy. `t`: the time (seconds); `dt`: how long the frame before lasted (what a moving thing's stretch is drawn
   * for). `what`: 'all'; 'still' (the strokes alone, which stand while the picture does); 'moving' (the rest).
   */
  function paint(g, pr, t, dt, what = 'all') {
    const t1 = now(), kind = pr.kind, N = pr.N, mulT = pr.mul, inv = pr.inv, tc = pr.tc, T = DRAW_PERIOD;
    C = pr.C; bend = !C.rigid; peirceG = pr.peirce || null;
    g.lineCap = 'round'; g.lineJoin = 'round';
    const hide = live && live.hide ? live.hide : null;
    const items = hide ? pr.items.filter((it) => !hide.has(it.id)) : pr.items, cs = pr.copies;
    const srcOf = (vi, hv) => (N > 1 ? mulT[vi * N + inv[hv]] : 0);
    let prims = 0, balls = 0;
    const line = (PM, px, pts, w, col, alpha, closed = false, stride = 0, fixedPx = 0) => {
      layRun(PM, kind, pts, stride || strideFor(pts, px, reach), closed);
      everywhere(pr, (ax, bx, ay, by, far, ss) => emitLine(col, w, alpha, ax, bx, ay, by, far, ss, fixedPx));
      prims++;
    };
    const strokeOf = (st, parts) => {
      for (const c of cs) {
        if (c.px < LEAST_PX) continue;
        const fade = c.px < 6 ? c.px / 6 : 1;
        for (const part of parts) line(c.PM, c.px, part.pts, st.w, inkCss(st.ink, tc, srcOf(c.vi, part.hv), pr.dark), st.a * fade);
      }
      flush(g);
    };
    if (what !== 'moving') for (const it of items) if (it.type === 'stroke') strokeOf(it, it.parts);
    if (what === 'still') { last.prims += prims; last.ms += now() - t1; return true; }
    if (live && live.parts && live.style) strokeOf(live.style, live.parts);

    // -- the moving things
    // (the time each value's copies show)
    const times = new Float64Array(N), prev = new Float64Array(N);
    for (let v = 0; v < N; v++) {
      const tau = tc && tc.m > 1 ? tc.vals[v].t / tc.m : 0;
      times[v] = copyTime(t, tau, T, pr.loop); prev[v] = times[v] - dt;
    }
    const moving = items.filter((it) => it.type !== 'stroke' || it.beads > 0);
    if (live && live.items) for (const it of live.items) moving.push(it);
    const dot = (PM, x, xPrev, r, col, alpha) => {
      nRun = 0; place(PM, x); if (xPrev) place(PM, xPrev);
      everywhere(pr, (ax, bx, ay, by, far, ss) => { emitDot(col, r, alpha, ax, bx, ay, by, far, ss); });
      balls++;
    };
    for (const it of moving) {
      if (it.type === 'stroke') {
        // (beads along a stroke: each part's beads are drawn by the copies that read the part's value)
        const way = strokeWayOf(it), by = [];
        if (!(way.len > 0)) continue;
        for (let v = 0; v < N; v++) {
          const out = [];
          for (const b of beadsAt(it, way, times[v], T)) {
            const at = alongStroke(kind, way, b.s), was = alongStroke(kind, way, Math.max(0, b.s - Math.abs(it.speed) * way.len * (dt / T)));
            out.push({ x: at.x, xp: dt > 0 && was.part === at.part ? was.x : null, hv: at.part.hv, k: b.k });
          }
          by.push(out);
        }
        const r = it.r > 0 ? it.r : 1.6 * it.w;
        for (const c of cs) {
          if (c.px < 3) continue;
          for (let v = 0; v < N; v++) for (const b of by[v]) {
            if (srcOf(c.vi, b.hv) !== v) continue;
            const edge = Math.min(1, 8 * b.k, 8 * (1 - b.k));
            dot(c.PM, b.x, b.xp, r, inkCss(it.ink, tc, v, pr.dark), it.a * edge);
          }
        }
        flush(g);
        continue;
      }
      const lw = it.w;
      if (it.type === 'wheel') {
        const rim = rimOf(it, kind), spokes = new Array(N).fill(null);
        const spokesAt = (v) => {
          if (spokes[v]) return spokes[v];
          const th = wheelTurn(it, times[v], T), sweep = th - wheelTurn(it, prev[v], T), tips = [];
          for (let j = 0; j < it.n; j++) {
            const a = th + (TAU * j) / it.n;
            tips.push({ tip: step(kind, it.q, turned(kind, it.q, it.dir, a), it.r), was: step(kind, it.q, turned(kind, it.q, it.dir, a - sweep), it.r), half: step(kind, it.q, turned(kind, it.q, it.dir, a - sweep / 2), it.r) });
          }
          return (spokes[v] = { tips, sweep: Math.abs(sweep) });
        };
        for (const c of cs) {
          if (c.px < LEAST_PX) continue;
          const src = srcOf(c.vi, it.hv), col = inkCss(it.ink, tc, src, pr.dark), fade = c.px < 6 ? c.px / 6 : 1;
          line(c.PM, c.px, rim, lw, col, it.a * fade, true, c.px > 120 ? 1 : c.px > 40 ? 2 : 4);
          if (c.px < 5) continue;
          const sp = spokesAt(src);
          // (how far a spoke's tip went in the frame, on the screen)
          C.put(c.PM, it.q, o4);
          const sweepPx = sp.sweep * it.r * o4[2], wPx = Math.max(THIN_PX, lw * o4[2]);
          for (let j = 0; j < sp.tips.length; j++) {
            const s = sp.tips[j];
            if (sweepPx > 2 * wPx) {
              // (a fast spoke: the wedge it swept, as much fainter as the wedge is wider than the spoke)
              nRun = 0; place(c.PM, it.q); place(c.PM, s.was); place(c.PM, s.half); place(c.PM, s.tip);
              everywhere(pr, (ax, bx, ay, by) => emitFill(col, it.a * fade * Math.min(1, (2 * wPx) / sweepPx), ax, bx, ay, by));
            } else line(c.PM, c.px, [it.q[0], it.q[1], it.q[2], s.tip[0], s.tip[1], s.tip[2]], lw, col, it.a * fade, false, 1);
            // (one spoke carries a bob at its tip, so that a turn can be told from a spoke's step)
            if (j === 0) dot(c.PM, s.tip, sweepPx > 1.5 ? s.was : null, 1.9 * lw, col, it.a * fade);
          }
          dot(c.PM, it.q, null, 1.5 * lw, col, it.a * fade);
        }
        flush(g);
      } else if (it.type === 'cannon') {
        const way = wayOf(it), legs = way.legs, closed = !!it.closed;
        // (each value's balls, each given to the value of the copies that draw the leg it is on)
        const by = [];
        for (let v = 0; v < N; v++) by.push([]);
        const tmp = [];
        for (let v = 0; v < N; v++) {
          for (const b of ballsAt(it, way, times[v], tmp)) {
            const at = alongFlight(kind, legs, b.s), leg = legs[at.leg];
            const sWas = Math.max(leg.s0, b.s - way.v * dt), was = sWas < b.s ? step(kind, leg.x, leg.d, sWas - leg.s0) : null;
            const vi = N > 1 ? mulT[mulT[v * N + it.hv] * N + leg.hv] : 0;
            // (a ball of a way that does not close comes out of the barrel and fades at its end; of one that closes, neither)
            const edge = closed ? 1 : Math.min(1, 12 * b.k + 0.25, 6 * (1 - b.k));
            by[vi].push({ x: at.x, was, src: v, edge });
          }
        }
        const tip = step(kind, it.q, it.dir, 3.2 * it.r);
        const barrel = [it.q[0], it.q[1], it.q[2], tip[0], tip[1], tip[2]], base = circle(kind, it.q, it.dir, 1.7 * it.r, 14);
        for (const c of cs) {
          if (c.px < LEAST_PX) continue;
          const fade = c.px < 6 ? c.px / 6 : 1;
          for (const b of by[c.vi]) dot(c.PM, b.x, b.was, it.r, inkCss(it.ink, tc, b.src, pr.dark), it.a * fade * b.edge);
          if (c.px < 5) continue;
          const col = inkCss(it.ink, tc, srcOf(c.vi, it.hv), pr.dark);
          line(c.PM, c.px, barrel, 1.5 * it.r, col, 0.9 * it.a * fade, false, 1);
          line(c.PM, c.px, base, lw, col, it.a * fade, true, 1);
        }
        flush(g);
      } else if (it.type === 'pulse') {
        const ringsBy = new Array(N).fill(null);
        const of = (v) => ringsBy[v] || (ringsBy[v] = ringsAt(it, times[v], T, []).map((r) => ({ pts: circle(kind, it.q, it.dir, Math.max(1e-4, r.rho), 48), k: r.k })));
        for (const c of cs) {
          if (c.px < LEAST_PX) continue;
          const src = srcOf(c.vi, it.hv), col = inkCss(it.ink, tc, src, pr.dark), fade = c.px < 6 ? c.px / 6 : 1;
          for (const r of of(src)) line(c.PM, c.px, r.pts, lw, col, it.a * fade * (1 - r.k) * (1 - r.k), true, c.px > 120 ? 1 : c.px > 40 ? 2 : 4);
          if (c.px >= 5) dot(c.PM, it.q, null, 1.6 * lw, col, it.a * fade);
        }
        flush(g);
      }
    }
    // -- what is shown of a thing while a hand is on it: a cannon's way (every leg in every copy, dashed), and a
    //    ring round the thing the bar's counts belong to
    const shown = live && live.ways ? live.ways : null, pickedId = deps.getPicked ? deps.getPicked() : null;
    const picked = pickedId ? moving.find((it) => it.id === pickedId && it.type !== 'stroke') : null;
    if ((shown && shown.length) || picked) {
      g.save(); g.setLineDash([3, 5]);
      for (const el of shown || []) {
        const way = wayOf(el);
        for (const c of cs) {
          if (c.px < 12) continue;
          for (const leg of way.legs) {
            if (!(leg.s1 > leg.s0)) continue;
            const e = step(kind, leg.x, leg.d, leg.s1 - leg.s0);
            // (the copy c draws this leg for the copy of the cannon whose ball is on it there)
            const src = N > 1 ? mulT[srcOf(c.vi, leg.hv) * N + inv[el.hv]] : 0;
            line(c.PM, c.px, [leg.x[0], leg.x[1], leg.x[2], e[0], e[1], e[2]], 0, inkCss(el.ink, tc, src, pr.dark), 0.7, false, 1, WAY_PX);
          }
        }
      }
      if (picked) {
        const ring = circle(kind, picked.q, picked.dir, (picked.type === 'pulse' ? 2.5 * picked.w : reachOf(picked)) + 0.35 * picked.w, 40);
        for (const c of cs) if (c.px >= 12) line(c.PM, c.px, ring, 0, pr.dark ? '#ffffff' : '#000000', 0.5, true, 1, WAY_PX);
      }
      flush(g);
      g.restore();
    }
    let drawn = 0;
    for (const c of cs) if (c.px >= LEAST_PX) drawn++;
    last.drawn = drawn; last.prims += prims; last.balls = balls; last.ms += now() - t1; last.t = t; last.loop = pr.loop; last.N = N;
    return true;
  }

  function clear({ W, H }, forShutter = false) {
    const dpr = Math.min(2, (typeof window !== 'undefined' && window.devicePixelRatio) || 1);
    if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) { canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); shownKey = ''; }
    if (forShutter && baked > 0) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    shownKey = '';
  }
  /** How long the frame before this one lasted (seconds), for what moves by itself: a sixtieth where it is not known. */
  function frameSpan(t) {
    const d = prevT === null ? 1 / 60 : t - prevT;
    prevT = t;
    return held !== null ? 0 : d > 0 && d < 0.1 ? d : 1 / 60;
  }
  /** The strokes on a canvas of their own, made again only when they, the copies or the inks have changed. */
  function layStill(pr, key) {
    if (typeof document === 'undefined') return false;
    if (!stillCv) stillCv = document.createElement('canvas');
    if (stillCv.width !== canvas.width || stillCv.height !== canvas.height) { stillCv.width = canvas.width; stillCv.height = canvas.height; stillKey = ''; }
    if (stillKey !== key) {
      const g = stillCv.getContext('2d'), dpr = canvas.width / Math.max(1, pr.W);
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, stillCv.width, stillCv.height);
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      paint(g, pr, 0, 0, 'still');
      stillKey = key;
    }
    return true;
  }
  /**
   * One frame on the canvas here. A drawing in which nothing moves is drawn once and left; where things move, the
   * strokes are kept on a canvas of their own and only what moves is drawn again each frame.
   */
  function draw() {
    lastDrawAt = clock();
    const size = paneSize(), wasBaked = baked > 0;
    baked = 0; own = false;
    shutter.hide();
    const pr = prepare(size);
    if (!pr) { clear(size); return; }
    const t = time(), dt = frameSpan(t), going = moves(pr);
    const key = [copiesKey, pr.rev, pr.dark ? 1 : 0, live && live.hide ? live.rev || 0 : ''].join('|');
    const sized = canvas.width > 0 && Math.abs(canvas.width / Math.max(1, size.W) - Math.min(2, (typeof window !== 'undefined' && window.devicePixelRatio) || 1)) < 0.01;
    if (!going && !wasBaked && sized && key === shownKey) { last.skipped = (last.skipped || 0) + 1; return; }
    clear(size);
    if (going && layStill(pr, key)) {
      ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(stillCv, 0, 0); ctx.restore();
      paint(ctx, pr, t, dt, 'moving');
    } else paint(ctx, pr, t, dt, 'all');
    shownKey = key;
  }

  /**
   * One frame through the Clocks' shutter for a turning sphere (clocks-view.js, sphereShutter: the same reading of the
   * motion, and the same exposure, which fades at both ends from a step an eye cannot follow: exposure.js). `overlay`:
   * the pane's canvas of marks, names and rim, exposed with the drawing where the pane hands it over.
   */
  function sphereShutter(motion, overlay) {
    // (the step before this one, if the shutter drew it and the frame is the next: after a rest an exposure has no soft end)
    const at = now(), stepBefore = at - shutAt <= 60 ? shutTravelPx : 0;
    shutTravelPx = 0; shutAt = at;
    why = !motion ? 'no motion' : motion.kind !== 'S' ? 'not a sphere\'s motion' : !(motion.open > 0) ? 'shutter shut' : '';
    if (why) return false;
    const disc = deps.getDisc(), G = disc && disc.sphereGeom ? disc.sphereGeom() : null;
    if (!G) { why = 'no chart'; return false; }
    const chart = disc.sphereChart, om = motion.omega, w = om && om.radPerSec > 0 ? om.radPerSec : 0, open = exposureSpan(motion);
    let mode = 2, travel = 0, axis = null, angle = 0, slide = null;
    if (chart === 'peirce') {
      if (w * open * G.S > 0.75 || !motion.peirceVel) { why = 'the sphere turns in the square'; return false; }
      slide = [G.S * motion.peirceVel[0] * open, -G.S * motion.peirceVel[1] * open];
      travel = Math.hypot(slide[0], slide[1]);
    } else {
      if (!(w > 1e-9)) { why = 'no turn'; return false; }
      mode = chart === 'globe' ? 0 : chart === 'projdisc' ? 3 : chart === 'lambert' ? 4 : 1;
      angle = w * open;
      axis = [om.wx / w, om.wy / w, om.wz / w];
      travel = angle * (mode === 0 ? G.Rpx : (mode === 3 || mode === 4 ? G.Rpx * 0.5 : G.S));
    }
    if (!(travel >= 1.5)) { why = 'under a pixel and a half of travel'; return false; }
    shutTravelPx = travel;
    const ramp = Math.min(1, (travel - 1.5) / 1.5), size = paneSize();
    clear(size, true);
    const frames = motion.shutter >= 0 ? motion.shutter : motion.open / (motion.frameT > 0 ? motion.frameT : 1 / 60);
    const soft = softEnd(travel, frames, stepBefore, Math.min(size.W, size.H));
    const most = mode === 1 ? travel * 0.5 * (1 + (G.rVis || 1) ** 2) : (mode === 3 ? 2 * travel : travel);
    const taps = Math.max(6, Math.min(96, Math.ceil((most * ramp * (1 + soft)) / 0.75)));
    const scale = (mode === 0 || mode === 3 || mode === 4) ? G.Rpx : G.S;
    const pr = prepare(size);
    if (!pr || typeof document === 'undefined') return false;
    if (!srcCv) srcCv = document.createElement('canvas');
    if (srcCv.width !== canvas.width || srcCv.height !== canvas.height) { srcCv.width = canvas.width; srcCv.height = canvas.height; }
    const g = srcCv.getContext('2d'), dpr = canvas.width / Math.max(1, pr.W);
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const bg = groundBehind(pr.dark);
    if (bg) { g.fillStyle = bg; g.fillRect(0, 0, pr.W, pr.H); } else g.clearRect(0, 0, pr.W, pr.H);
    const t = time();
    paint(g, pr, t, frameSpan(t));
    if (overlay) g.drawImage(overlay, 0, 0, pr.W, pr.H);
    const done = shutter.blur({ W: size.W, H: size.H, mode, geom: [G.cx, G.cy, scale], axis, angle: angle * ramp, slide: slide ? [slide[0] * ramp, slide[1] * ramp] : null, taps, soft, src: srcCv });
    if (!done) { why = 'the shutter\'s canvas would not draw'; return false; }
    baked = now(); own = true; ownMarks = !!overlay; why = ''; ownTaps = shutter.moments(); ownSteps = 1 + soft; shownKey = '';
    return true;
  }

  const BAKED_MOST = 220;
  const tick = () => {
    raf = 0;
    if (!on) return;
    if (synced) synced = false;
    else if (baked > 0) {
      if (now() - baked > BAKED_MOST) { if (deps.redraw) deps.redraw(); if (now() - baked > 4 * BAKED_MOST) draw(); }
    } else if (deps.isShown?.() !== false && !deps.paneAnimating?.()) {
      // (the things move by themselves while the pattern stands: a loop of its own, at the pane's own spacing)
      const elapsed = clock() - lastDrawAt;
      if (held === null && (elapsed < 0 || elapsed >= (1000 / 60) * 0.78 || deps.getMotionRate?.() !== '60hz')) draw();
    }
    raf = requestAnimationFrame(tick);
  };
  function setOn(want) {
    want = !!want;
    if (want === on) return;
    if (raf) { cancelAnimationFrame(raf); raf = 0; }
    on = want;
    canvas.hidden = !on;
    baked = 0; bakedNow = false; own = false; shownKey = ''; stillKey = '';
    shutter.hide();
    if (on) {
      lastDrawAt = -Infinity; copiesKey = ''; prevT = null;
      if (!t0) t0 = clock();
      raf = requestAnimationFrame(tick);
    } else { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, canvas.width, canvas.height); stillCv = null; }
  }

  return {
    setOn, isOn: () => on, time,
    /** The pane has drawn: this print for that same frame. */
    sync: (o) => {
      if (!on) return;
      synced = true;
      if (baked > 0 && bakedNow) { bakedNow = false; return; }
      if (o && o.kind === 'S' && sphereShutter(o.motion, o.sphereOverlay)) {
        // (the marks went through the shutter with the drawing: the sharp ones are taken off the pane's canvas)
        if (o.sphereOverlay) {
          const cv = o.sphereOverlay, c2 = cv.getContext('2d');
          c2.save(); c2.resetTransform(); c2.clearRect(0, 0, cv.width, cv.height); c2.restore();
        }
        return;
      }
      draw();
    },
    shuttered: () => (on && own && baked > 0 ? ownTaps : 0),
    shutterPasses: shutter.passes,
    exposedMarks: () => on && own && baked > 0 && ownMarks,
    /** The length of that shutter's exposure, in steps of the picture: 1 the even step, up to 2 with its soft end. */
    shutterSteps: () => (on && own && baked > 0 ? ownSteps : 0),
    /** The print onto the pane's own canvas g, for the pane to take through its shutter with the rest of the moving picture. */
    paintInto: (g) => {
      if (!on) return false;
      const pr = prepare();
      if (!pr) return false;
      g.save();
      const bg = groundBehind(pr.dark);
      if (bg) { g.fillStyle = bg; g.fillRect(0, 0, pr.W, pr.H); }
      const t = time();
      paint(g, pr, t, frameSpan(t));
      g.restore();
      clear(pr, true);
      shutter.hide();
      baked = now(); bakedNow = true; own = false;
      return true;
    },
    pause: (paused, at) => { if (at === undefined && on) at = last.t; holdAt(paused ? at ?? 0 : null); },
    pausedAt: () => held,
    seek: (t) => { holdAt(t); shownKey = ''; if (on && !(baked > 0)) draw(); else if (on && deps.redraw) deps.redraw(); return time(); },
    ground: () => groundBehind(deps.dark ? !!deps.dark() : true),
    /** What is under the hand, to draw with the rest (see `live` above), or null. */
    setLive: (l) => { live = l; shownKey = ''; if (on && !(baked > 0) && held !== null) draw(); },
    /** Something changed that the loop would not see by itself (a paused picture, a new drawing, the theme). */
    touch: () => { copiesKey = ''; reachKey = ''; shownKey = ''; stillKey = ''; for (const k of Object.keys(grounds)) delete grounds[k]; if (on && !(baked > 0)) draw(); },
    /**
     * For the hand: the piece and its frames as they are now, { kind, set, locate, sig (the surface's name, whatever
     * its shape), base, tc, loop, toPiece(p) (a point of the picture as a point of the piece's frame), scaleAt(p)
     * (pixels to a length of the surface at a point of the picture) }, or null.
     */
    frame: () => {
      const gr = ground();
      if (!gr) return null;
      const kind = set.kind, Cc = carrier(gr.disc, kind), I = [1, 0, 0, 0, 1, 0, 0, 0, 1], o = [0, 0, 0, 0];
      return {
        ...lite(gr),
        toPiece: (p) => fixPoint(kind, apply3(gr.F.toPieceM, kind === 'H' ? onH(p) : p)),
        scaleAt: (p) => (Cc && Cc.put(I, kind === 'H' ? onH(p) : p, o) ? o[2] : 0),
      };
    },
    state: () => ({ on, held: held !== null, ...last, baked: baked > 0, shutter: baked > 0 ? (own ? 'own' : 'pane') : '', why, reach, still: !!stillKey }),
  };
}

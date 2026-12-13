// draw-view.js — the Draw print on its canvas (draw.js has what a drawing is, and why).
//
// A canvas of its own under the pattern's marks, as the Clocks have (clocks-view.js): every stroke of the drawing is
// laid in every copy of the surface's piece that the picture shows, each point of its band carried to the screen by
// the chart the picture is in. So a stroke far out in the disc is the disc's picture of that stroke, one on the globe
// ends at the limb, and the same drawing stands in every chart.
//
// What a copy shows goes by its size on the screen alone, the same whether the picture stands or moves
// (DESIGN_PRINCIPLES.md, 7): a limb of a stroke that is small there is laid as one band, a large one chunk by chunk,
// each with the fineness that is good at the size it has. Nothing comes or goes at once: ink that the chart shows
// narrower than half a pixel is drawn thinner still, and is gone at a quarter; and where there are more copies than
// are laid (a disc of the hyperbolic plane holds any number), the ink of the smallest that are laid thins away
// toward the size of the largest left out. While the picture moves the pane asks for the drawing on its own canvas and passes it through the picture's
// shutter with the marks (disc.js, underPaint; DESIGN_PRINCIPLES.md, 3); on a sphere, where the pane has no such
// blur, it goes through the Clocks' (clocks-shutter-gl.js).
//
// One fill for each run of strokes that one ink can take (draw.js, paintGroups): the bands of all the copies of
// those strokes are one path, every piece of it wound the same way, so that where a copy lies over its mirror image
// the ink is laid once and a marker is no darker there.

import { apply3, invIso } from './tc-group.js';
import { tcGroup, tcLocate } from './tc-kernel.js';
import { buildClocks, clockCopies } from './clocks.js';
import { carrier, peirceOf } from './clocks-view.js';
import { peirceVisibleTiles, PEIRCE_TILE } from './sphere-chart.js';
import { drawSphereDiscRim } from './sphere-draw.js';
import { createClocksShutter } from './clocks-shutter-gl.js';
import { exposureSpan } from './chain-gl-geom.js';
import { softEnd } from './exposure.js';
import {
  DRAW_TOOL, DRAW_TOOLS, inkCss, isDrawTool, isDrawInk, makeStroke, limbsOf, chunkLod, lodFor, lodScale, createDrawing, paintGroups, nearestImage, fixOn, distOn,
  CHUNK_PX,
} from './draw.js';

const MOST = 1600;            // copies of the piece laid at most
const MOST_FLAT = 4000;       // ... of the flat plane as it lies, where a copy is a path the browser carries whole
const BUDGET = 9000;          // limbs laid at most, over all the copies: a long drawing is shown in fewer copies, the largest
const LEAST_COPIES = 200;     // ... and in no fewer than this
const INK1 = 0.5, INK0 = 0.25; // ink the chart shows narrower than INK1 (css pixels) is drawn thinner, and at INK0 not at all
const LEAST_FLAT = 0.05;      // (the flat plane as it lies shows all its ink at one width, which is left as it is down to this)
const CUT_ROOM = 1.5;         // where the walk stopped at its most, ink is gone by the largest size left out, and whole from this many times it
const WHOLE_PX = 90;          // a limb that reaches no farther than this on the screen is laid as one band
const AREA = 1e-4;            // a piece of band smaller than this (css pixels squared, twice over) is no piece
const TAU = 2 * Math.PI;
const onH = (q) => [q[0], q[1], Math.sqrt(1 + q[0] * q[0] + q[1] * q[1])];
const MOVE_PX = 0.7;          // the pointer's places closer than this to the one before are that one
const BAKED_MOST = 220;

// ---------------------------------------------------------------------------------------------------------------
// A chunk's band on the screen, into a path. X, Y: where its points stand (css pixels); S: 1 shown, 2 hidden behind a
// limb (and then standing on the limb), 0 nowhere. Every piece goes in wound the same way (its area by the shoelace
// rule positive), since a fill by winding number lays pieces wound against one another as a hole.

function tri(path, X, Y, i, j, k, a2) {
  if (a2 > AREA) { path.moveTo(X[i], Y[i]); path.lineTo(X[j], Y[j]); path.lineTo(X[k], Y[k]); }
  else if (a2 < -AREA) { path.moveTo(X[i], Y[i]); path.lineTo(X[k], Y[k]); path.lineTo(X[j], Y[j]); }
}

/** A stretch of band from the place a to the place b of a run that begins at s0: one piece, round the left side and back along the right. */
function strip(path, X, Y, s0, a, b, sgn) {
  if (sgn > 0) {
    path.moveTo(X[s0 + 2 * a], Y[s0 + 2 * a]);
    for (let i = a + 1; i <= b; i++) path.lineTo(X[s0 + 2 * i], Y[s0 + 2 * i]);
    for (let i = b; i >= a; i--) path.lineTo(X[s0 + 2 * i + 1], Y[s0 + 2 * i + 1]);
  } else {
    path.moveTo(X[s0 + 2 * a + 1], Y[s0 + 2 * a + 1]);
    for (let i = a + 1; i <= b; i++) path.lineTo(X[s0 + 2 * i + 1], Y[s0 + 2 * i + 1]);
    for (let i = b; i >= a; i--) path.lineTo(X[s0 + 2 * i], Y[s0 + 2 * i]);
  }
}

/**
 * The whole chunk where the chart shows a band in one piece. `tear`: where the chart may tear a band (a far pole, a
 * disc that shows the sphere's far point as its rim), a piece with a side longer than this is torn and left out; 0
 * where it never does. Gives how many pieces went in.
 */
export function layBand(path, lod, X, Y, S, tear = 0) {
  const runs = lod.runs, dots = lod.dots;
  let pieces = 0;
  for (let r = 0; r < runs.length; r += 2) {
    const s0 = runs[r], n = runs[r + 1];
    let a = -1, sgn = 0;
    for (let i = 0; i + 1 < n; i++) {
      const l0 = s0 + 2 * i, r0 = l0 + 1, l1 = l0 + 2, r1 = l0 + 3;
      let q = 2;                                           // 2: this piece is not drawn
      if (S[l0] && S[r0] && S[l1] && S[r1] && (S[l0] === 1 || S[r0] === 1 || S[l1] === 1 || S[r1] === 1)) {
        const ex = X[l1] - X[l0], ey = Y[l1] - Y[l0], fx = X[r1] - X[l0], fy = Y[r1] - Y[l0], gx = X[r0] - X[l0], gy = Y[r0] - Y[l0];
        if (!tear || (Math.abs(ex) < tear && Math.abs(ey) < tear && Math.abs(fx) < tear && Math.abs(fy) < tear && Math.abs(gx) < tear && Math.abs(gy) < tear)) {
          // (twice the areas of its two halves: the same sign, and it is a four-sided piece that lies flat; else its
          // sides cross, as they do inside a tight curl, and each half goes in by itself)
          const a1 = ex * fy - fx * ey, a2 = fx * gy - gx * fy;
          q = a1 > AREA && a2 > AREA ? 1 : a1 < -AREA && a2 < -AREA ? -1 : 0;
          if (q === 0) { tri(path, X, Y, l0, l1, r1, a1); tri(path, X, Y, l0, r1, r0, a2); pieces++; }
        }
      }
      if (q === 1 || q === -1) {
        if (a < 0) { a = i; sgn = q; } else if (q !== sgn) { strip(path, X, Y, s0, a, i, sgn); pieces++; a = i; sgn = q; }
      } else if (a >= 0) { strip(path, X, Y, s0, a, i, sgn); pieces++; a = -1; }
    }
    if (a >= 0) { strip(path, X, Y, s0, a, n - 1, sgn); pieces++; }
  }
  for (let d = 0; d < dots.length; d += 2) {
    const s0 = dots[d], m = dots[d + 1];
    let ok = true, shown = false, area = 0;
    for (let i = 0; i < m && ok; i++) {
      const p = s0 + i, q = s0 + (i + 1 < m ? i + 1 : 0);
      if (!S[p]) ok = false;
      else {
        if (S[p] === 1) shown = true;
        if (tear && (Math.abs(X[q] - X[p]) > tear || Math.abs(Y[q] - Y[p]) > tear)) ok = false;
        area += X[p] * Y[q] - X[q] * Y[p];
      }
    }
    if (!ok || !shown || !(Math.abs(area) > AREA)) continue;
    if (area > 0) { path.moveTo(X[s0], Y[s0]); for (let i = 1; i < m; i++) path.lineTo(X[s0 + i], Y[s0 + i]); }
    else { path.moveTo(X[s0], Y[s0]); for (let i = m - 1; i >= 1; i--) path.lineTo(X[s0 + i], Y[s0 + i]); }
    pieces++;
  }
  return pieces;
}

/** The band's points drawn toward its middle line, so that it is the part f as wide: each place's two points toward each other, each dot toward its own middle. */
export function thinBand(lod, X, Y, f) {
  const runs = lod.runs, dots = lod.dots;
  for (let r = 0; r < runs.length; r += 2) {
    const s0 = runs[r], n = runs[r + 1];
    for (let i = 0; i < n; i++) {
      const l = s0 + 2 * i, q = l + 1, mx = 0.5 * (X[l] + X[q]), my = 0.5 * (Y[l] + Y[q]);
      X[l] = mx + f * (X[l] - mx); Y[l] = my + f * (Y[l] - my); X[q] = mx + f * (X[q] - mx); Y[q] = my + f * (Y[q] - my);
    }
  }
  for (let d = 0; d < dots.length; d += 2) {
    const s0 = dots[d], m = dots[d + 1];
    let mx = 0, my = 0;
    for (let i = 0; i < m; i++) { mx += X[s0 + i]; my += Y[s0 + i]; }
    mx /= m; my /= m;
    for (let i = 0; i < m; i++) { X[s0 + i] = mx + f * (X[s0 + i] - mx); Y[s0 + i] = my + f * (Y[s0 + i] - my); }
  }
}

/**
 * deps: { canvas, getModel(), getBase() (the surface's own piece, as the Clocks have it), getDisc(), foldedToPiece(model,
 * base) (hyperbolic: the picture into the piece's frame), dark(), redraw() (ask the pane for a picture), isShown(),
 * paneAnimating(), surfaceKey() (a name for the surface, under which its drawing is kept), store ({ get(key),
 * set(key, text) }: where drawings are kept between visits), onChange() (the drawing changed) }.
 *   setOn(on)            the print is up
 *   sync(o)              the pane drew in this frame: draw again now, so that marks and drawing are one picture
 *   paintInto(g)         the pane asks for the drawing on its own canvas, to pass it through the picture's shutter
 *   begin / extend / end / cancel    a stroke under the hand
 *   undo / redo / clear, setTool / setInk, state()
 */
export function createDrawView(deps) {
  const canvas = deps.canvas;
  const none = {
    setOn() {}, sync() {}, paintInto: () => false, isOn: () => false, shuttered: () => 0, exposedMarks: () => false, shutterPasses: () => 0, shutterSteps: () => 0, ground: () => '',
    begin: () => false, extend() {}, end: () => false, cancel() {}, undo: () => false, redo: () => false, clear: () => false, canUndo: () => false, canRedo: () => false, isEmpty: () => true,
    setTool() {}, setInk() {}, tool: () => 'pen', ink: () => 'ink', isStroking: () => false, state: () => ({ on: false }), refresh() {},
  };
  if (!canvas || typeof canvas.getContext !== 'function') return none;
  const ctx = canvas.getContext('2d');
  let on = false, raf = 0;
  let tool = 'pen', ink = 'ink';
  let set = null, setFor = null, grp = null;
  let drawing = null, drawingKey = '';
  const kept = new Map();                                  // (the drawings of the surfaces seen in this visit, by their names)
  let baked = 0, bakedNow = false, synced = false;
  const shutter = createClocksShutter(canvas);
  let own = false, ownMarks = false, srcCv = null, why = '', ownTaps = 0;
  // (the shutter's last frame: its exposure's length in steps, its way in css pixels, and when it was drawn. The soft
  // end of an exposure is as long as the step before it was: exposure.js)
  let ownSteps = 1, shutTravelPx = 0, shutAt = -Infinity;
  let live = null;                                         // (the stroke under the hand)
  let laid = null;                                         // (the committed strokes' paths for the view that is up)
  let snap = null, snapKey = '';                           // (the committed drawing as a picture, under a stroke being drawn)
  const walkCache = {};
  let last = { copies: 0, cut: 0, chunks: 0, laid: 0, pieces: 0, ms: 0, kind: null, problem: '' };
  const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
  let X = new Float32Array(512), Y = new Float32Array(512), S = new Uint8Array(512), U = new Float32Array(512), Vv = new Float32Array(512);
  const room = (n) => { if (X.length < n) { const m = Math.max(n, 2 * X.length); X = new Float32Array(m); Y = new Float32Array(m); S = new Uint8Array(m); U = new Float32Array(m); Vv = new Float32Array(m); } };

  // -- the drawing of the surface that is up, and the store
  const store = deps.store || null;
  const storeName = (key) => 'orbiflow.draw.' + key;
  function drawingNow() {
    const m = deps.getModel();
    if (!m || m.kind === 'B') return null;
    const key = m.kind + '.' + (deps.surfaceKey ? deps.surfaceKey() : '');
    if (drawing && key === drawingKey) return drawing;
    let d = kept.get(key);
    if (!d) {
      d = createDrawing(m.kind);
      if (store) { try { const text = store.get(storeName(key)); if (text) d.load(JSON.parse(text)); } catch { /* a store that cannot be read holds no drawing */ } }
      kept.set(key, d);
    }
    drawing = d; drawingKey = key; laid = null; snap = null; live = null;
    return d;
  }
  function save() {
    if (!store || !drawing) return;
    try {
      if (drawing.isEmpty()) store.set(storeName(drawingKey), '');
      else store.set(storeName(drawingKey), JSON.stringify(drawing.encode()));
    } catch { /* a full store: the drawing stays for this visit */ }
  }
  const changed = (what) => { laid = null; snap = null; save(); if (deps.onChange) deps.onChange(what); };

  /** The colour that shows behind this canvas (the stage's own ground), found once for each of the two themes. */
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

  // -- the surface's piece, and the picture's frame against it
  function pieceNow() {
    const m = deps.getModel();
    if (!m || m.kind === 'B') return null;
    const base = deps.getBase();
    if (!base || base.kind !== m.kind) return null;
    if (setFor !== base) {
      grp = tcGroup(base);
      const flat = base.kind === 'E' && !base.rosette ? { e1: base.e1, e2: base.e2, inv: base.inv, frieze: !!base.frieze, stripHalf: base.stripHalf || 0, scrollAngle: base.scrollAngle } : null;
      set = grp ? buildClocks(grp, null, flat, !!(base.rosette || base.hasFunnel)) : null;
      setFor = base; laid = null; snap = null;
    }
    return set ? { m, base } : null;
  }
  function frames(m, base) {
    if (m.kind === 'H') {
      const T = deps.foldedToPiece(m, base);
      if (!T) return null;
      const Ti = invIso('H', T);
      return { toPicM: Ti, toPieceM: T, toPiece: (p) => onH(apply3(T, p)) };
    }
    const V = m.st.view, Vi = invIso(m.kind === 'S' ? 'S' : 'E', V);
    return { toPicM: V, toPieceM: Vi, toPiece: (p) => apply3(Vi, p) };
  }
  /**
   * Where a limb stands for the piece that is up: the symmetry that brings its middle into the home copy (`f`), its
   * middle there (`c`), and its two ends and the middles of its chunks there, each chunk's on the chunk as `hc`.
   */
  function homeOf(limb) {
    if (limb.homeSet === set) return limb.home;
    const kind = set.kind, loc = tcLocate(set.tc, limb.c), f = loc.f;
    const plain = f.every((x, i) => Math.abs(x - (i % 4 === 0 ? 1 : 0)) < 1e-12);
    limb.homeSet = set; limb.home = { f, c: fixOn(kind, apply3(f, limb.c)), plain };
    limb.flat = null;
    for (const ch of limb.chunks) { if (ch !== limb) { ch.hc = fixOn(kind, apply3(f, ch.c)); ch.flat = null; } }
    return limb.home;
  }

  function paneSize() {
    const disc = deps.getDisc(), rect = disc && disc.rect();
    return rect ? { W: Math.round(rect.width), H: Math.round(rect.height) } : { W: 0, H: 0 };
  }

  /**
   * The copies of the piece and the chart for the picture as it is now: { W, H, dark, kind, C, T, copies, key, … },
   * or null where there is nothing to draw on.
   */
  function prepare(size = paneSize()) {
    const disc = deps.getDisc(), t1 = now(), { W, H } = size;
    last = { copies: 0, cut: 0, chunks: 0, laid: 0, pieces: 0, ms: 0, kind: null, problem: '' };
    if (!on || !disc || !(W > 2) || !(H > 2)) return null;
    const piece = pieceNow(), d = drawingNow();
    if (!piece || !d) { last.problem = piece ? 'no drawing' : 'no piece'; return null; }
    const { m, base } = piece, kind = set.kind;
    last.kind = kind;
    const F = frames(m, base);
    if (!F) { last.problem = 'no frame'; return null; }
    const C = carrier(disc, kind);
    if (!C) { last.problem = 'no chart'; return null; }
    const dark = deps.dark ? !!deps.dark() : true, T = F.toPicM, peirce = C.peirce;
    const chart = kind === 'S' ? disc.sphereChart : kind === 'E' ? disc.euclidChart : disc.chart;
    const projection = kind === 'H' && disc.chart === 'uhp' ? disc.uhpAngle
      : kind === 'E' && disc.euclidChart === 'riemann' ? disc.riemannView
      : kind === 'E' && disc.euclidChart === 'logpolar' ? disc.lpPanY : '';
    const key = [W, H, disc.zoom || 1, chart, projection, T.map((x) => x.toFixed(6)).join(','), peirce ? peirce.ox.toFixed(4) + ',' + peirce.oy.toFixed(4) : ''].join('|');
    return { W, H, dark, kind, chart, C, T, F, key, t1, disc, discClip: kind === 'S' && (chart === 'projdisc' || chart === 'lambert') ? C.limb : null };
  }

  /**
   * The copies of the piece that may show some of these strokes, the largest first; `slot` names whose they are (the
   * drawing's, or the stroke's under the hand), since each keeps its walk while the picture stands.
   */
  const walks = {};
  function copiesFor(pr, strokes, slot) {
    const { W, H, kind, C, T, disc } = pr;
    // (how far the strokes reach from the piece's own point, their widest ink, and how many limbs they are)
    let reach = 0, widest = 0, limbs = 0;
    for (const st of strokes) for (const lb of limbsOf(st)) { const h = homeOf(lb); reach = Math.max(reach, distOn(kind, set.q, h.c) + lb.r); widest = Math.max(widest, lb.hw); limbs++; }
    if (!(reach > 0) || !limbs) return [];
    // (a walk is kept while the strokes reach about as far and are about as wide)
    reach = Math.ceil(reach * 8) / 8; widest = 2 ** (Math.ceil(Math.log2(widest) * 4) / 4);
    const most = Math.max(LEAST_COPIES, Math.min(C.rigid ? MOST_FLAT : MOST, Math.floor(BUDGET / limbs)));
    const stamp = reach + ':' + widest + ':' + most, was = walks[slot];
    if (was && was.key === pr.key && was.set === set && was.stamp === stamp) return was.list;
    // (a copy shows its far parts larger than its own point where the chart's size changes across it: in the
    // hyperbolic plane by as much as e to the reach)
    const w3 = [0, 0, 0, 0], limb = C.limb, taken = new Set(), swell = kind === 'H' ? Math.exp(Math.min(reach, 4)) : C.rigid ? 1 : 2.5;
    const least = C.rigid ? LEAST_FLAT : INK0;
    const wanted = (M, centre) => {
      if (kind === 'S') return 1;
      const st = C.put(T, centre, w3);
      if (!st) return 0;
      const sx = w3[0], sy = w3[1], px = reach * w3[2];
      if (!(2 * widest * w3[2] * swell >= least)) return 0;
      if (st === 2 && limb && !(w3[3] > -(1.2 * px) / limb.R - 0.02)) return 0;
      // (the margin: as far as the strokes reach at the size things have here, and half as much again, since the
      // chart may show the next copy larger)
      const pad = 1.5 * px + 24;
      if (C.period) { if (!(sy > -pad && sy < H + pad)) return 0; } else if (!(sx > -pad && sx < W + pad && sy > -pad && sy < H + pad)) return 0;
      // (a chart that winds the plane round, as a frieze's ring does, shows many copies at one place: one of them is drawn)
      const spot = Math.round(sx * 2) * 65536 + Math.round(sy * 2);
      if (taken.has(spot)) return 0;
      taken.add(spot);
      return Math.max(px, 1e-6);
    };
    let seed = null;
    if (kind !== 'S') {
      // (from the copy under the picture's middle; where the chart has no point there, a ring's hole, from one beside it)
      for (const [fx, fy] of [[0.5, 0.5], [0.75, 0.5], [0.5, 0.25], [0.25, 0.5], [0.5, 0.75]]) {
        const mid = disc.toPoint(W * fx, H * fy);
        if (mid && mid.p) { const loc = tcLocate(set.tc, pr.F.toPiece(mid.p)); seed = { M: loc.g, vi: loc.vi }; break; }
      }
    }
    const list = clockCopies(set, wanted, seed, most, kind === 'H' ? walkCache : null);
    // (where the walk stopped at its most with copies still waiting: the size by which ink is gone. Not on the flat
    // plane as it lies, whose copies are all one size.)
    list.gone = list.cut && !C.rigid && kind !== 'S' ? list.least : 0;
    walks[slot] = { key: pr.key, set, stamp, list };
    return list;
  }

  /**
   * The strokes' bands in every copy, one path for each run of strokes that one fill takes: [{ tool, ink, path }].
   */
  function lay(pr, groups, slot = 'drawing') {
    const { W, H, kind, C, T } = pr, out = [];
    if (typeof Path2D !== 'function') return out;
    const all = [];
    for (const g of groups) for (const s of g.strokes) all.push(s);
    const copies = all.length ? copiesFor(pr, all, slot) : [];
    if (slot === 'drawing') { last.copies = copies.length; last.cut = copies.gone || 0; }
    const o4 = [0, 0, 0, 0], x3 = [0, 0, 0], PM = new Array(9), QM = new Array(9), q3 = [0, 0, 0], zb = [0, 0];
    const limb = C.limb, peirce = C.peirce, period = C.period, rigid = !!C.rigid, side = Math.max(W, H);
    // (where a chart may tear a band: the stereographic chart's far pole, the equal-area disc's rim, which is one
    // point of the sphere. A chart with a limb shows what is hidden as standing on the limb, and tears nothing.)
    const tear = peirce ? 0.3 * peirce.S * PEIRCE_TILE : C.pieces && (!limb || pr.chart === 'lambert') ? 0.45 * side : 0;
    const tiles = peirce ? peirceVisibleTiles(peirce, 3.2 * (PEIRCE_TILE / 2)) : null;
    // (how much larger than at its middle a piece of a stroke may be shown: the hyperbolic plane's charts by no more
    // than e to its reach; a globe and the flat plane as it lies by nothing; the other charts by what its two ends say)
    const even = rigid || (kind === 'S' && pr.chart === 'globe'), growOf = (r) => (kind === 'H' ? Math.exp(Math.min(1.5, r)) : even ? 1 : 1.25);
    const behindOf = (r) => -Math.sin(Math.min(1.5, r * 1.05)) - 1e-6;
    const sphereLimb = !!limb && kind === 'S' && pr.chart !== 'lambert';
    // (the flat plane as it lies: every copy is the same band moved, turned or turned over, and the browser carries a
    // path so by itself. The band as a path of its own points, at the size its fineness is for, wound either way,
    // made once.)
    const flatOf = (stroke, node, k) => {
      if (!node.flat) node.flat = [];
      if (node.flat[k]) return node.flat[k];
      const lod = chunkLod(stroke, node, k), n = lod.nv, u = lodScale(stroke.s0, k);
      room(n);
      for (let i = 0; i < n; i++) { X[i] = u * lod.V[3 * i]; Y[i] = u * lod.V[3 * i + 1]; S[i] = 1; }
      const fwd = new Path2D(), rev = new Path2D();
      layBand(fwd, lod, X, Y, S, 0);
      for (let i = 0; i < n; i++) Y[i] = -Y[i];
      layBand(rev, lod, X, Y, S, 0);
      return (node.flat[k] = { fwd, rev, n, u });
    };
    let o0 = 0, o1 = 0, sc = 1;
    if (rigid) { C.put([1, 0, 0, 0, 1, 0, 0, 0, 1], [0, 0, 1], o4); o0 = o4[0]; o1 = o4[1]; sc = o4[2]; }
    let path = null, any = 0;
    /** One piece of a stroke (a limb or a chunk) in the copy whose matrix for it is Q, at the fineness k, the part f as wide. */
    const emit = (stroke, node, Q, k, f) => {
      if (rigid) {
        const fl = flatOf(stroke, node, k), det = Q[0] * Q[4] - Q[1] * Q[3], v = sc / fl.u;
        // (the screen's y runs down: a copy that is not turned over comes out wound the other way, and takes the path that was)
        if (det > 0) path.addPath(fl.rev, { a: v * Q[0], b: -v * Q[3], c: -v * Q[1], d: v * Q[4], e: o0 + sc * Q[2], f: o1 - sc * Q[5] });
        else path.addPath(fl.fwd, { a: v * Q[0], b: -v * Q[3], c: v * Q[1], d: -v * Q[4], e: o0 + sc * Q[2], f: o1 - sc * Q[5] });
        any++; last.chunks++; last.laid += fl.n;
        return;
      }
      const lod = chunkLod(stroke, node, k), n = lod.nv, V = lod.V;
      room(n);
      let shown = 0, pieces = 0;
      if (peirce) {
        // Peirce's square: the band in the square's own plane, point after point, each the nearest of its places
        // to the one before, so that what is near on the sphere stays near in the plane; then that band in every
        // tile (those of one kind are slid copies, those of the other turned half round). A piece that lies
        // over one of the chart's four branch points has no one place, and is left out as torn.
        const Tl = PEIRCE_TILE;
        let pu = 0, pv = 0, u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
        for (let i = 0; i < n; i++) {
          x3[0] = V[3 * i]; x3[1] = V[3 * i + 1]; x3[2] = V[3 * i + 2];
          C.space(Q, x3, q3);
          const l = Math.sqrt(q3[0] * q3[0] + q3[1] * q3[1] + q3[2] * q3[2]) || 1;
          q3[0] /= l; q3[1] /= l; q3[2] /= l;
          peirceOf(q3, zb);
          let u = zb[0], v = zb[1];
          if (!(Number.isFinite(u) && Number.isFinite(v))) { S[i] = 0; continue; }
          if (shown) {
            const m0 = Math.round(pu / Tl), n0 = Math.round(pv / Tl), a0 = u, b0 = v;
            let bd = Infinity;
            for (let dm = -1; dm <= 1; dm++) for (let dn = -1; dn <= 1; dn++) {
              const mm = m0 + dm, nn = n0 + dn, ev = ((mm + nn) & 1) === 0;
              const cu = ev ? mm * Tl + a0 : mm * Tl - a0, cv = ev ? nn * Tl + b0 : nn * Tl - b0;
              const d = (cu - pu) * (cu - pu) + (cv - pv) * (cv - pv);
              if (d < bd) { bd = d; u = cu; v = cv; }
            }
          }
          U[i] = u; Vv[i] = v; S[i] = 1; shown++; pu = u; pv = v;
          if (u < u0) u0 = u; if (u > u1) u1 = u; if (v < v0) v0 = v; if (v > v1) v1 = v;
        }
        if (!shown) return;
        if (f < 1) thinBand(lod, U, Vv, f);
        for (const tl of tiles) {
          const sg = tl.even ? 1 : -1, bx = peirce.cx + peirce.S * (tl.m * Tl + peirce.ox), by = peirce.cy - peirce.S * (tl.n * Tl + peirce.oy), kx = peirce.S * sg, ky = -peirce.S * sg;
          const xa = bx + kx * u0, xb = bx + kx * u1, ya = by + ky * v0, yb = by + ky * v1;
          if (Math.max(xa, xb) < 0 || Math.min(xa, xb) > W || Math.max(ya, yb) < 0 || Math.min(ya, yb) > H) continue;
          for (let i = 0; i < n; i++) { X[i] = bx + kx * U[i]; Y[i] = by + ky * Vv[i]; }
          pieces += layBand(path, lod, X, Y, S, tear);
        }
      } else if (period) {
        // (the unrolled rosette shows the plane over and over along x: the band in one piece, each point beside
        // the one before, then in every one of its places that the picture holds)
        let prev = 0, x0 = Infinity, x1 = -Infinity;
        for (let i = 0; i < n; i++) {
          x3[0] = V[3 * i]; x3[1] = V[3 * i + 1]; x3[2] = V[3 * i + 2];
          const st = C.put(Q, x3, o4);
          S[i] = st;
          if (!st) { U[i] = prev; Y[i] = 0; continue; }
          let x = o4[0];
          if (shown) { const d = x - prev; if (d > 0.5 * period) x -= period * Math.round(d / period); else if (d < -0.5 * period) x += period * Math.round(-d / period); }
          U[i] = x; Y[i] = o4[1]; prev = x; shown++;
          if (x < x0) x0 = x; if (x > x1) x1 = x;
        }
        if (!shown) return;
        if (f < 1) thinBand(lod, U, Y, f);
        for (let t = Math.ceil(-x1 / period); x0 + t * period < W; t++) {
          for (let i = 0; i < n; i++) X[i] = U[i] + t * period;
          pieces += layBand(path, lod, X, Y, S, 0);
        }
      } else {
        for (let i = 0; i < n; i++) {
          x3[0] = V[3 * i]; x3[1] = V[3 * i + 1]; x3[2] = V[3 * i + 2];
          const st = C.put(Q, x3, o4);
          X[i] = o4[0]; Y[i] = o4[1]; S[i] = st; if (st === 1) shown++;
        }
        if (!shown) return;
        if (f < 1) thinBand(lod, X, Y, f);
        pieces = layBand(path, lod, X, Y, S, tear);
      }
      if (pieces) { any++; last.chunks++; last.laid += n; last.pieces += pieces; }
    };
    /** How wide ink of the half width hw is drawn where the chart's size is s, as a part of its own width: 1, or less where it is thin. */
    const inkPart = (hw, s) => { const w = 2 * hw * s; return rigid ? (w >= LEAST_FLAT ? 1 : 0) : w >= INK1 ? 1 : w <= INK0 ? 0 : (w - INK0) / (INK1 - INK0); };
    for (const g of groups) {
      path = new Path2D(); any = 0;
      for (const c of copies) {
        // (the ink of the smallest copies that are laid thins away toward the largest left out)
        const cutPart = copies.gone > 0 ? Math.min(1, Math.max(0, (c.rank / copies.gone - 1) / (CUT_ROOM - 1))) : 1;
        if (!(cutPart > 0)) continue;
        // (the copy's matrix in the picture: the picture's matrix times the copy's)
        const M = c.M;
        for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) PM[3 * i + j] = T[3 * i] * M[j] + T[3 * i + 1] * M[3 + j] + T[3 * i + 2] * M[6 + j];
        for (const stroke of g.strokes) {
          for (const lb of limbsOf(stroke)) {
            const home = homeOf(lb);
            // (the copy's matrix for this limb: the limb as it was drawn, brought home, carried to the copy)
            let Q = PM;
            if (!home.plain) {
              const fm = home.f;
              for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) QM[3 * i + j] = PM[3 * i] * fm[j] + PM[3 * i + 1] * fm[3 + j] + PM[3 * i + 2] * fm[6 + j];
              Q = QM;
            }
            const st0 = C.put(PM, home.c, o4), s = o4[2], one = lb.chunks.length === 1;
            if (st0) {
              const sMost = s * growOf(lb.r), px = lb.r * sMost;
              if (!(inkPart(lb.hw, sMost) > 0)) continue;
              if (sphereLimb && o4[3] < behindOf(lb.r)) continue;
              if (!period && !peirce && st0 === 1 && (o4[0] < -px - 2 || o4[0] > W + px + 2 || o4[1] < -px - 2 || o4[1] > H + px + 2)) continue;
              if (period && (o4[1] < -px - 2 || o4[1] > H + px + 2)) continue;
              if (one || px <= WHOLE_PX) {
                // (as one band, at the fineness for its middle and a little over: its far end is then a part of a pixel
                // off at most, on a band no longer than a thumb is wide)
                const part = cutPart * inkPart(lb.hw, s);
                if (part > 0) emit(stroke, lb, Q, lodFor(stroke.s0, Math.min(sMost, 1.35 * s)), part);
                continue;
              }
            } else if (one) continue;
            // (a limb that is large here, or whose middle the chart has no place for: chunk by chunk)
            for (const ch of lb.chunks) {
              const stc = C.put(PM, ch.hc, o4);
              if (!stc) continue;
              const sc1 = o4[2], sM = sc1 * growOf(ch.r), cpx = ch.r * sM, part = cutPart * inkPart(ch.hw, sc1);
              if (!(part > 0)) continue;
              if (sphereLimb && o4[3] < behindOf(ch.r)) continue;
              if (!period && !peirce && stc === 1 && (o4[0] < -cpx - 2 || o4[0] > W + cpx + 2 || o4[1] < -cpx - 2 || o4[1] > H + cpx + 2)) continue;
              if (period && (o4[1] < -cpx - 2 || o4[1] > H + cpx + 2)) continue;
              emit(stroke, ch, Q, lodFor(stroke.s0, sM), part);
            }
          }
        }
      }
      out.push({ tool: g.tool, ink: g.ink, path: any ? path : null });
    }
    return out;
  }

  /** The fills of some laid strokes onto g. `ground`: the picture stands on this colour (an eraser lays it back); '': g is see-through and an eraser takes ink away. */
  function fills(g, laidGroups, dark, ground) {
    for (const it of laidGroups) {
      if (!it.path) continue;
      if (it.tool === 'eraser') {
        g.globalAlpha = 1;
        if (ground) { g.globalCompositeOperation = 'source-over'; g.fillStyle = ground; } else { g.globalCompositeOperation = 'destination-out'; g.fillStyle = '#000'; }
      } else {
        g.globalCompositeOperation = 'source-over';
        g.globalAlpha = (DRAW_TOOL[it.tool] || DRAW_TOOL.pen).alpha;
        g.fillStyle = inkCss(it.ink, dark);
      }
      g.fill(it.path, 'nonzero');
    }
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  }

  /** The committed strokes' paths for this view, kept while the view and the drawing stand. */
  function laidFor(pr) {
    const d = drawing;
    if (laid && laid.key === pr.key && laid.stamp === d.stamp && laid.set === set) return laid.groups;
    const groups = lay(pr, paintGroups(d.strokes));
    laid = { key: pr.key, stamp: d.stamp, set, groups };
    return groups;
  }
  /** The stroke under the hand as laid strokes: what of it has settled, kept, and its tail, laid anew. */
  function liveLaid(pr) {
    if (!live || !live.pts.length) return [];
    if (live.laidKey !== pr.key || live.laidSet !== set) { live.laidKey = pr.key; live.laidSet = set; for (const part of live.parts) part.path = null; }
    const path = new Path2D();
    let any = false;
    const add = (stroke, part) => {
      let p = part && part.path;
      if (!p) {
        const got = lay(pr, [{ tool: live.tool, ink: live.ink, strokes: [stroke] }], part ? 'part' : 'tail');
        p = got[0] && got[0].path;
        if (part) part.path = p || new Path2D();
      }
      if (p) { path.addPath(p); any = true; }
    };
    for (const part of live.parts) add(part.stroke, part);
    const tail = tailStroke();
    if (tail) add(tail, null);
    return any ? [{ tool: live.tool, ink: live.ink, path }] : [];
  }

  /** The whole drawing onto g (its transform set for css pixels). */
  function paint(g, pr, ground, withRim) {
    const clip = !!pr.discClip;
    if (clip) { g.save(); g.beginPath(); g.arc(pr.discClip.cx, pr.discClip.cy, pr.discClip.R, 0, TAU); g.clip(); }
    const groups = laidFor(pr), t2 = now();
    fills(g, groups, pr.dark, ground);
    if (live) fills(g, liveLaid(pr), pr.dark, ground);
    if (clip) { g.restore(); if (withRim) drawSphereDiscRim(g, pr.discClip.cx, pr.discClip.cy, pr.discClip.R, pr.dark, pr.chart === 'projdisc'); }
    last.ms = now() - pr.t1; last.layMs = t2 - pr.t1; last.fillMs = now() - t2;
    last.strokes = drawing ? drawing.strokes.length : 0;
  }

  /** The canvas here, at the picture's size, and empty. */
  function clear({ W, H }, forShutter = false) {
    const dpr = Math.min(2, (typeof window !== 'undefined' && window.devicePixelRatio) || 1);
    if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) { canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); snap = null; }
    if (forShutter && baked > 0) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
  }

  /** One frame on the canvas here. */
  function draw() {
    const size = paneSize();
    clear(size);
    baked = 0; own = false;
    shutter.hide();
    const pr = prepare(size);
    if (pr) paint(ctx, pr, '', true);
  }

  /**
   * A stroke under the hand, while the picture stands: the committed drawing is laid down as the picture it was when
   * the stroke began, and the stroke over it, so that a long drawing is not laid again at every move of the hand.
   */
  function drawLive() {
    if (!on || !live) return;
    if (baked > 0 || (deps.paneAnimating && deps.paneAnimating())) { if (deps.redraw) deps.redraw(); return; }
    const size = paneSize(), pr = prepare(size);
    if (!pr) return;
    const dpr = Math.min(2, (typeof window !== 'undefined' && window.devicePixelRatio) || 1);
    const key = pr.key + '|' + drawing.stamp + '|' + pr.dark + '|' + canvas.width + 'x' + canvas.height;
    if (!snap || snapKey !== key) {
      if (!snap && typeof document !== 'undefined') snap = document.createElement('canvas');
      if (!snap) { draw(); return; }
      if (snap.width !== canvas.width || snap.height !== canvas.height) { snap.width = canvas.width; snap.height = canvas.height; }
      const h = snap.getContext('2d');
      h.setTransform(1, 0, 0, 1, 0, 0); h.clearRect(0, 0, snap.width, snap.height); h.setTransform(dpr, 0, 0, dpr, 0, 0);
      const clip = !!pr.discClip;
      if (clip) { h.save(); h.beginPath(); h.arc(pr.discClip.cx, pr.discClip.cy, pr.discClip.R, 0, TAU); h.clip(); }
      fills(h, laidFor(pr), pr.dark, '');
      if (clip) h.restore();
      snapKey = key;
    }
    clear(size);
    ctx.drawImage(snap, 0, 0, size.W, size.H);
    const clip = !!pr.discClip;
    if (clip) { ctx.save(); ctx.beginPath(); ctx.arc(pr.discClip.cx, pr.discClip.cy, pr.discClip.R, 0, TAU); ctx.clip(); }
    fills(ctx, liveLaid(pr), pr.dark, '');
    if (clip) { ctx.restore(); drawSphereDiscRim(ctx, pr.discClip.cx, pr.discClip.cy, pr.discClip.R, pr.dark, pr.chart === 'projdisc'); }
    last.ms = now() - pr.t1;
  }

  /**
   * One frame through the sphere's shutter (clocks-shutter-gl.js: the globe or a disc turning, the stereographic
   * chart turning, Peirce's square sliding), as the Clocks go through it. true if the frame was drawn that way.
   */
  function sphereShutter(motion, overlay) {
    // (the step before this one, if the shutter drew it and the frame is the next: a frame the shutter did not draw,
    // and one over 60 ms after the last, count as rest, and after rest an exposure has no soft end)
    const at = now(), stepBefore = at - shutAt <= 60 ? shutTravelPx : 0;
    shutTravelPx = 0; shutAt = at;
    why = !motion ? 'no motion' : motion.kind !== 'S' ? 'not a sphere\'s motion' : !(motion.open > 0) ? 'shutter shut' : '';
    if (why) return false;
    const disc = deps.getDisc(), G = disc && disc.sphereGeom ? disc.sphereGeom() : null;
    if (!G) { why = 'no chart'; return false; }
    const chart = disc.sphereChart, om = motion.omega, w = om && om.radPerSec > 0 ? om.radPerSec : 0;
    const open = exposureSpan(motion);
    let mode = 2, travel = 0, axis = null, angle = 0, slide = null;
    if (chart === 'peirce') {
      if (w * open * G.S > 0.75 || !motion.peirceVel) { why = 'the sphere turns in the square'; return false; }
      slide = [G.S * motion.peirceVel[0] * open, -G.S * motion.peirceVel[1] * open];
      travel = Math.sqrt(slide[0] * slide[0] + slide[1] * slide[1]);
    } else {
      if (!(w > 1e-9)) { why = 'no turn'; return false; }
      mode = chart === 'globe' ? 0 : chart === 'projdisc' ? 3 : chart === 'lambert' ? 4 : 1;
      angle = w * open;
      axis = [om.wx / w, om.wy / w, om.wz / w];
      travel = angle * (mode === 0 ? G.Rpx : (mode === 3 || mode === 4 ? G.Rpx * 0.5 : G.S));
    }
    if (!(travel >= 1.5)) { why = 'under a pixel and a half of travel'; return false; }
    shutTravelPx = travel;
    const ramp = Math.min(1, (travel - 1.5) / 1.5);
    const size = paneSize();
    clear(size, true);
    // (the exposure's soft end, as the rule asks at this step, this shutter setting and this picture's size)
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
    paint(g, pr, bg, true);
    if (overlay) g.drawImage(overlay, 0, 0, pr.W, pr.H);
    const done = shutter.blur({
      W: size.W, H: size.H, mode, geom: [G.cx, G.cy, scale], axis, angle: angle * ramp,
      slide: slide ? [slide[0] * ramp, slide[1] * ramp] : null, taps, soft, src: srcCv,
    });
    if (!done) { why = 'the shutter\'s canvas would not draw'; return false; }
    baked = now(); own = true; ownMarks = !!overlay; why = ''; ownTaps = shutter.moments(); ownSteps = 1 + soft;
    return true;
  }

  // (while the pane has the drawing in its own picture, blurred by the shutter, nothing is drawn here: the pane draws a
  // sharp picture when the motion ends, and the drawing comes back with it. Should it not, it comes back by itself.)
  const tick = () => {
    raf = 0;
    if (!on) return;
    if (synced) synced = false;
    else if (baked > 0 && now() - baked > BAKED_MOST) { if (deps.redraw) deps.redraw(); if (now() - baked > 4 * BAKED_MOST) draw(); }
    if (baked > 0) raf = requestAnimationFrame(tick);
  };

  function setOn(want) {
    want = !!want;
    if (want === on) return;
    if (raf) { cancelAnimationFrame(raf); raf = 0; }
    on = want;
    canvas.hidden = !on;
    baked = 0; bakedNow = false; own = false;
    shutter.hide();
    laid = null; snap = null; for (const k of Object.keys(walks)) delete walks[k];
    if (!on) { live = null; ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, canvas.width, canvas.height); }
  }

  // -- a stroke under the hand
  /** The pointer's place as a point of the piece's frame, and the size of the picture there (css pixels to a unit). */
  function placeOf(at) {
    const piece = pieceNow(), disc = deps.getDisc();
    if (!piece || !at || !at.p || !disc) return null;
    const F = frames(piece.m, piece.base), C = F ? carrier(disc, set.kind) : null;
    if (!C) return null;
    const x = fixOn(set.kind, F.toPiece(at.p)), o4 = [0, 0, 0, 0];
    if (!C.put(F.toPicM, x, o4) || !(o4[2] > 0)) return null;
    return { x, s: o4[2] };
  }
  /** Half a stroke's width at a place, in the model's length: the tool's width in pixels there, and the pencil's pressure. */
  function halfWidth(s, press) {
    const t = DRAW_TOOL[live ? live.tool : tool] || DRAW_TOOL.pen, name = live ? live.tool : tool;
    const k = !(press > 0) ? 1 : name === 'pen' ? 0.55 + 0.95 * press : name === 'marker' ? 0.8 + 0.4 * press : 1;
    return (0.5 * t.px * k) / s;
  }
  function tailStroke() {
    if (!live) return null;
    const a = live.settled, pts = live.pts.slice(a), hw = live.hw.slice(a);
    return pts.length ? makeStroke({ kind: live.kind, tool: live.tool, ink: live.ink, pts, hw, s0: live.s0 }) : null;
  }
  /**
   * A stroke begins. `at`: the pane's own account of the pointer's place (disc.toPoint); `xy`: that place on the
   * canvas, css pixels; `press`: a pencil's pressure, 0 where the pointer has none. false where the chart has no
   * point there.
   */
  function begin(id, at, xy, press = 0) {
    if (!on) return false;
    const d = drawingNow(), pl = placeOf(at);
    if (!d || !pl) return false;
    // (brought into the home copy of the piece, so that a drawing begun far out is kept near the piece's own point)
    const loc = tcLocate(set.tc, pl.x), x = fixOn(set.kind, apply3(loc.f, pl.x));
    live = { id, kind: set.kind, tool, ink, f0: loc.f, pts: [x], hw: [0], s0: pl.s, xy: [xy[0], xy[1]], parts: [], settled: 0, len: 0, t0: now(), px: 0, laidKey: '', laidSet: null };
    live.hw[0] = halfWidth(pl.s, press);
    drawLive();
    return true;
  }
  function extend(id, at, xy, press = 0) {
    if (!live || live.id !== id) return;
    const dx = xy[0] - live.xy[0], dy = xy[1] - live.xy[1], step = Math.hypot(dx, dy);
    if (step < MOVE_PX) return;
    const pl = placeOf(at);
    if (!pl) return;
    const lastPt = live.pts[live.pts.length - 1];
    let x = fixOn(live.kind, apply3(live.f0, pl.x));
    // (the picture's own frame may have been stood on another copy since the last place: the stroke goes on beside it)
    if (distOn(live.kind, x, lastPt) * pl.s > 3 * step + 12) x = nearestImage(live.kind, set.walls, x, lastPt);
    live.pts.push(x); live.hw.push(halfWidth(pl.s, press));
    live.s0 = Math.max(live.s0, pl.s); live.px += step; live.len += step; live.xy = [xy[0], xy[1]];
    // (what lies well behind the hand has settled: it is made a part of its own and laid once)
    if (live.len > CHUNK_PX && live.pts.length - live.settled > 8) {
      const b = live.pts.length - 4, a = live.settled;
      const part = makeStroke({ kind: live.kind, tool: live.tool, ink: live.ink, pts: live.pts.slice(a, b + 1), hw: live.hw.slice(a, b + 1), s0: live.s0 });
      if (part) live.parts.push({ stroke: part, path: null });
      live.settled = b; live.len = 0;
    }
  }
  /**
   * The stroke ends. `swept`: a second finger came down and the two now hold the picture (pattern-gestures.js): a
   * stroke that had hardly begun was the first of the two fingers landing, and is taken back.
   */
  function end(id, swept = false) {
    if (!live || live.id !== id) return false;
    const L = live;
    live = null;
    const young = now() - L.t0 < 260 || L.px < 26;
    if (swept && young) { snap = null; if (on) { if (baked > 0) { if (deps.redraw) deps.redraw(); } else draw(); } return false; }
    const stroke = makeStroke({ kind: L.kind, tool: L.tool, ink: L.ink, pts: L.pts, hw: L.hw, s0: L.s0 });
    const d = drawingNow();
    if (!stroke || !d || !d.add(stroke)) { if (on) draw(); return false; }
    changed('stroke');
    if (on) { if (baked > 0) { if (deps.redraw) deps.redraw(); } else draw(); }
    return true;
  }
  function cancel(id) {
    if (!live || (id !== undefined && live.id !== id)) return;
    live = null; snap = null;
    if (on && !(baked > 0)) draw();
  }
  const after = (ok, what) => { if (ok) { changed(what); if (on) { if (baked > 0) { if (deps.redraw) deps.redraw(); } else draw(); } } return ok; };

  return {
    setOn, isOn: () => on,
    /** The pane has drawn (`o`: what it was asked to draw): the drawing for that same frame. */
    sync: (o) => {
      if (!on) return;
      synced = true;
      if (!raf && (bakedNow || o?.motion)) raf = requestAnimationFrame(tick);
      if (baked > 0 && bakedNow) { bakedNow = false; return; }              // (it is in the pane's own picture)
      if (o && o.kind === 'S' && sphereShutter(o.motion, o.sphereOverlay)) {
        if (o.sphereOverlay) {
          const cv = o.sphereOverlay, g = cv.getContext('2d');
          g.save(); g.resetTransform(); g.clearRect(0, 0, cv.width, cv.height); g.restore();
        }
        return;
      }
      draw();
    },
    /** Whether the drawing now stands on the sphere's shutter's canvas, and with how many moments (the page tells its meters that a blur is on). */
    shuttered: () => (on && own && baked > 0 ? ownTaps : 0),
    shutterPasses: shutter.passes,
    /** The length of that shutter's exposure, in steps of the picture: 1 the even step, up to 2 with its soft end. */
    shutterSteps: () => (on && own && baked > 0 ? ownSteps : 0),
    exposedMarks: () => on && own && baked > 0 && ownMarks,
    /**
     * The drawing onto the pane's own canvas g (its transform set for css pixels), for the pane to blur with the rest
     * of the moving picture. true if it was drawn there: the canvas here is then left empty.
     */
    paintInto: (g) => {
      if (!on) return false;
      const pr = prepare();
      if (!pr) return false;
      g.save();
      // (the pane's shutter is made for a picture with no see-through parts: the drawing goes in on the ground that
      // shows behind this canvas, and is the same picture as the one that stands here while nothing moves)
      const bg = groundBehind(pr.dark);
      if (bg) { g.fillStyle = bg; g.fillRect(0, 0, pr.W, pr.H); }
      paint(g, pr, bg, false);
      g.restore();
      clear(pr, true);
      shutter.hide();
      baked = now(); bakedNow = true; own = false;
      return true;
    },
    ground: () => groundBehind(deps.dark ? !!deps.dark() : true),
    begin, extend, end, cancel,
    /** The stroke under the hand drawn now (the hand has moved; several places may have come in one event). */
    refresh: drawLive,
    isStroking: () => !!live,
    undo: () => { const d = drawingNow(); return after(!!d && d.undo(), 'undo'); },
    redo: () => { const d = drawingNow(); return after(!!d && d.redo(), 'redo'); },
    clear: () => { const d = drawingNow(); return after(!!d && d.clear(), 'clear'); },
    canUndo: () => { const d = drawingNow(); return !!d && d.canUndo(); },
    canRedo: () => { const d = drawingNow(); return !!d && d.canRedo(); },
    isEmpty: () => { const d = drawingNow(); return !d || d.isEmpty(); },
    setTool: (t) => { if (isDrawTool(t)) tool = t; return tool; },
    setInk: (k) => { if (isDrawInk(k)) ink = k; return ink; },
    tool: () => tool, ink: () => ink,
    tools: () => DRAW_TOOLS.slice(),
    /** For the checks: what is drawn. */
    state: () => {
      const d = drawingNow();
      return {
        on, tool, ink, strokes: d ? d.strokes.length : 0, canUndo: !!d && d.canUndo(), canRedo: !!d && d.canRedo(), stroking: !!live,
        ...last, baked: baked > 0, shutter: baked > 0 ? (own ? 'own' : 'pane') : '', why,
        key: drawingKey, points: d ? d.strokes.reduce((a, s) => a + s.n, 0) : 0,
        widths: d ? d.strokes.map((s) => +(2 * s.W[0] * s.s0).toFixed(2)) : [],
      };
    },
  };
}

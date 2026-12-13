// drum.js — the Drum print's programme: the surface as a drum skin. Where it is struck and bowed, at which pitch
// and when, and what the engine that solves the skin's motion (drum-gl.js, on the fluid's own ground) is told.
// Pure: no DOM, no WebGL (test/drum.test.js).
//   buildDrum(model, domain, sc, prev) -> the set: voices, the waves' lengths, the skin's measures
//   stepDrum(set, dt), partAt(set, t), drumFrame(set, look) -> what the engine is handed for one picture
//   drumEngine(set) -> the skin's own numbers on this surface
//
// The skin's height u is a function on the surface, so on the pattern it has every symmetry the surface has: a
// mirror is a free edge, a cone point a place where the skin is smooth. It obeys the wave equation with a little
// loss. Each special place of the surface has a turn:
//   struck   the skin is struck there, and the wave is seen at its own speed: it goes round the surface and
//            through itself
//   bowed    the skin is bowed there, at a pitch that rises slowly through the pitches at which the surface rings.
//            Near each of those the motion is one standing wave, and sand lies along the lines where the skin keeps
//            still: the figures of Chladni (Entdeckungen über die Theorie des Klanges, 1787). A bowed skin swings
//            too fast to see, so it is solved many times faster than it is shown, and shown as a stroboscope shows
//            it: the swing at the bow's own pitch, turned slowly.
// Whether the pitches at which a shape rings tell the shape is Kac's question ("Can one hear the shape of a drum?",
// 1966); Gordon, Webb and Wolpert (1992) answered no, and Buser, Conway, Doyle and Semmler, "Some planar isospectral
// domains" (1994), gave the simplest pairs.
//
// How many standing waves a surface of area A has below a pitch is, by Weyl's law, about A k² / 4π (k the waves'
// number, 2π over their length): the N-th has the length √(πA / N). The bow's pitches are told by N, so every
// surface has its first figures in the same time, whatever its size.

import { waveSites } from './waves.js';
import { JET_INKS, jetRadius, bodyArea } from './jets.js';
import { sigText } from './model.js';
import { nearbySplatCopies } from './fluid-domain.js';

const TAU = 2 * Math.PI;
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const smooth = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
const mix3 = (a, b, s) => [a[0] + (b[0] - a[0]) * s, a[1] + (b[1] - a[1]) * s, a[2] + (b[2] - a[2]) * s];

/**
 * The numbers of the print.
 *   period   seconds one swing takes on the screen: of the middle wave when the skin is struck, and of every figure
 *            when it is bowed
 *   modes    the bow's pitch goes from the surface's N-th standing wave to its M-th, by Weyl's count: [N, M]
 *   ring     seconds a struck wave is watched; bow: seconds the skin is then bowed
 *   in, out  seconds a part's picture comes in over, and goes out over at its end; wait: seconds a bowed figure
 *            is given before it is shown
 *   haste    how many times faster than it is shown the bowed skin is solved
 *   qRing    swings a struck skin rings on for; qBow: a bowed one (the sharper, the fewer standing waves answer one
 *            pitch: about 2N / qBow of them at the N-th)
 *   mass     the skin's own pull back to level, as a part of its lowest pitch: it keeps the skin from drifting
 *   thick    the loss of the shortest waves the grid can carry, as a part of the speed times a cell
 *   spot     the radius of the place that is struck and bowed, as a part of the shortest wave
 *   cells    cells of the skin's grid to its shortest wave, at least, where the grid is coarsest
 *   grid     the least and the most cells across the skin's grid on a flat or hyperbolic piece; ball: across a face
 *            of a ball's cube
 *   steps    the most steps of the skin one picture is given (where a surface would need more, the bowed figures
 *            come more slowly); lead: the same for a picture that opens stopped
 *   swings   swings the bowed swing is averaged over
 *   floor    a bowed figure this much weaker (in its swing squared) than the strongest of the last minute is shown
 *            weaker, and no figure is made of less; release: seconds over which the picture's measure of the
 *            skin's swing falls; memory: the minute; smooth: seconds the swing's mean is taken over; hold: a struck
 *            wave is drawn against the motion there is now, down to this part (squared) of the most there was
 *   gain     how steeply the ink follows the skin's height; base: the ink a level skin has; swing: how much more a
 *            crest has, and less a trough
 *   sand     how much of the ground the sand covers on a line; grain: the part of the mean swing under which it lies
 *   kick     how hard the skin is struck; push: how hard it is bowed (the picture is drawn against the skin's own
 *            mean swing, so neither sets a brightness)
 *   still    seconds into the bowing at which a print that opens stopped stands
 */
export const DRUM_TUNE = {
  period: 1.5,
  modes: [1, 10],
  ring: 7,
  bow: 30,
  in: 1.0,
  out: 0.8,
  wait: 0.3,
  haste: 24,
  qRing: 9,
  qBow: 26,
  mass: 0.3,
  thick: 0.08,
  spot: 0.17,
  cells: 12,
  grid: [96, 256],
  ball: [32, 128],
  steps: 40,
  lead: 100,
  swings: 3,
  floor: 0.05,
  release: 4,
  memory: 60,
  smooth: 0.12,
  hold: 0.1,
  gain: 0.9,
  base: 0.42,
  swing: 0.34,
  sand: 0.85,
  grain: 0.035,
  kick: 1,
  push: 1,
  still: 12,
};

/** The sand's colour on a dark ground and on a light one. */
export const DRUM_SAND = { night: [0.97, 0.93, 0.80], day: [0.20, 0.15, 0.10] };

/** The most places one voice's touch is told to the engine at (drum-shaders.js has room for these). */
export const DRUM_SPOTS = { flat: 48, ball: 128 };

const placeUV = (domain, P) => {
  const [ia, ib, ic, id] = domain.inv;
  return [ia * P[0] + ib * P[1], (domain.frieze ? 0.5 : 0) + ic * P[0] + id * P[1]];
};

/** The kind of the symmetry that keeps a feature still, as a word: features of one kind have one colour. */
function classOf(kind, order) {
  const k = kind === 'round' ? 'port' : kind;
  const n = order === Infinity ? 'inf' : Math.round(order) || 0;
  return k === 'cone' || k === 'corner' ? `${k}:${n}` : k;
}

/** The fluid's box of a hyperbolic piece, as the engine has it. */
export function drumBox(domain) {
  const r = (domain && domain.rBox) || 0.96, dc = domain && domain.domCenter, dh = domain && domain.domHalf;
  return { cx: dc ? dc[0] : 0, cy: dc ? dc[1] : 0, hx: dh ? dh[0] : r, hy: dh ? dh[1] : r };
}

/**
 * The area of the surface itself, in its geometry's own measure: what one copy of it takes of the pattern. A ball's
 * is the ball's over its symmetries; a flat piece's is its cell's over the symmetries that are not slides; a
 * hyperbolic surface's is −2πχ (of its body, where it has funnels).
 */
export function drumArea(model, domain) {
  if (!domain) return 0;
  if (domain.kind === 'S') return (4 * Math.PI) / Math.max(1, (domain.group || []).length);
  if (domain.kind === 'E') {
    if (domain.rosette) {
      const ro = domain.rosette, r = 0.5 * (ro.rim || 1) * (ro.cell || 1);
      return (Math.PI * r * r) / Math.max(1, ro.mirror ? 2 * ro.n : ro.n);
    }
    const cell = Math.abs(domain.e1[0] * domain.e2[1] - domain.e1[1] * domain.e2[0]);
    return cell / Math.max(1, (domain.syms || []).length);
  }
  const a = bodyArea(model);
  // (a surface that is all funnel has no body: its waves are given a pair of pants' room)
  return a > 1e-6 ? a : TAU;
}

/** The length of a surface's N-th standing wave, by Weyl's count. */
export const drumWave = (area, n) => Math.sqrt((Math.PI * area) / Math.max(1e-6, n));

const up = (x, step) => Math.ceil(x / step - 1e-9) * step;

/**
 * How many cells the skin's grid has across (a ball: across a face of its cube), so that its shortest wave has
 * DRUM_TUNE.cells of them where the grid is coarsest: at a hyperbolic piece's far side, at the middle of a cube's face.
 */
export function drumGrid(domain, short) {
  const T = DRUM_TUNE, cells = Math.max(4, T.cells), w = Math.max(1e-6, short);
  if (domain.kind === 'S') return clamp(up((2 * cells) / w, 16), T.ball[0], T.ball[1]);
  if (domain.kind === 'E') {
    const side = Math.max(Math.hypot(domain.e1[0], domain.e1[1]), Math.hypot(domain.e2[0], domain.e2[1]));
    return clamp(up((side * cells) / w, 32), T.grid[0], T.grid[1]);
  }
  const box = drumBox(domain), open = !!(domain.hasIdeal || domain.hasFunnel || (domain.cusps && domain.cusps.length));
  // (an open end takes the wave up before the disc's rim; a closed piece ends at its own far corner)
  const far2 = open ? 0.8 : Math.min(0.9, Math.pow(domain.rMaxP > 0 ? domain.rMaxP : 0.95, 2));
  const lam = 2 / (1 - far2);
  return clamp(up((2 * Math.max(box.hx, box.hy) * lam * cells) / w, 32), T.grid[0], T.grid[1]);
}

const apply3 = (g, p) => [g[0] * p[0] + g[1] * p[1] + g[2] * p[2], g[3] * p[0] + g[4] * p[1] + g[5] * p[2], g[6] * p[0] + g[7] * p[1] + g[8] * p[2]];

/** Every image of a place of a ball under the surface's own symmetries, each once. */
function imagesS(domain, P) {
  const n = Math.hypot(P[0], P[1], P[2]) || 1, p = [P[0] / n, P[1] / n, P[2] / n], out = [];
  for (const g of (Array.isArray(domain.group) && domain.group.length ? domain.group : [[1, 0, 0, 0, 1, 0, 0, 0, 1]])) {
    const q = apply3(g, p);
    if (!out.some((o) => o.q[0] * q[0] + o.q[1] * q[1] + o.q[2] * q[2] > 1 - 1e-9)) out.push({ q });
  }
  return out;
}

/** Where a surface with no special place is struck: a place of no note, the one the fluid itself measures from. */
function plainSite(domain) {
  if (domain.kind === 'S') return { fi: 0, kind: 'plain', order: 1, P: domain.p0 || [0.35, 0.25, 0.9] };
  if (domain.kind === 'E') {
    const uv = domain.uv0 || [0.37, 0.41], v = uv[1] - (domain.frieze ? 0.5 : 0);
    return { fi: 0, kind: 'plain', order: 1, P: [uv[0] * domain.e1[0] + v * domain.e2[0], uv[0] * domain.e1[1] + v * domain.e2[1], 1] };
  }
  const b = drumBox(domain), x = b.cx, y = b.cy, r2 = Math.min(0.9, x * x + y * y), k = 1 / (1 - r2);
  return { fi: 0, kind: 'plain', order: 1, P: [2 * x * k, 2 * y * k, (1 + r2) * k] };
}

/**
 * The drum of a surface on the fluid's ground `domain`.
 *   voices   the surface's special places, one voice for each feature, in the page's order: `fi`, its ink (the
 *            colour of the first feature of its kind, as the Ripples have it), and `spots`, the places it is struck
 *            and bowed at (a line that closes has more than one), each as the engine is told them
 *   area     the surface's own; lengths: of its longest and its shortest bowed wave; spot: the touch's radius
 *   speed    the skin's speed, in the geometry's measure a second of its own time; mass: its pull to level
 *   grid     the cells across its grid; t: the drum's clock, seconds
 */
export function buildDrum(model, domain, sc = null, prev = null) {
  const none = { kind: domain ? domain.kind : 'B', key: '', topo: '', drum: true, radius: 0, unit: 0, step: 0, area: 0, lengths: [0, 0], spot: 0, speed: 0, mass: 0, grid: 0, voices: [], t: 0, fresh: true, events: null, jets: [], wells: [] };
  if (!model || !domain || model.kind === 'B') return none;
  const K = domain.kind, T = DRUM_TUNE;
  let found = null;
  try { found = waveSites(model, domain, sc); } catch { found = null; }
  const sites = found ? found.sites : [plainSite(domain)];
  const area = drumArea(model, domain);
  if (!(area > 0) || !sites.length) return none;
  const n0 = Math.max(0.25, Math.min(T.modes[0], T.modes[1])), n1 = Math.max(n0 + 0.5, T.modes[1]);
  const long = drumWave(area, n0), short = drumWave(area, n1);
  const speed = Math.sqrt(long * short) / Math.max(0.2, T.period);
  const spot = Math.max(1e-4, T.spot * short);

  const fis = [...new Set(sites.map((s) => s.fi))].sort((x, y) => x - y);
  const first = new Map();
  for (const s of [...sites].sort((x, y) => x.fi - y.fi)) { const c = classOf(s.kind, s.order); if (!first.has(c)) first.set(c, s.fi); }
  const voices = fis.map((fi) => {
    const mine = sites.filter((s) => s.fi === fi), s0 = mine[0];
    const ink = (((first.get(classOf(s0.kind, s0.order)) % JET_INKS.length) + JET_INKS.length) % JET_INKS.length);
    let spots = [];
    if (K === 'E') {
      spots = mine.slice(0, DRUM_SPOTS.flat).map((s) => ({ kind: 'E', uv: placeUV(domain, s.P) }));
    } else if (K === 'S') {
      // (a ball's skin is not folded: what is done at a place is done at every image of it, or the wave would not
      // have the surface's symmetries. Where a line's places have more images than there is room for, its first has all of its own.)
      let room = DRUM_SPOTS.ball;
      for (const s of mine) {
        const copies = imagesS(domain, s.P);
        if (copies.length > room) break;
        spots.push({ kind: 'S', copies });
        room -= copies.length;
      }
    } else {
      const each = Math.max(1, Math.floor(DRUM_SPOTS.flat / mine.length));
      for (const s of mine.slice(0, DRUM_SPOTS.flat)) {
        let copies = [];
        try { copies = nearbySplatCopies(domain, s.P, [0, 0], 3 * spot, each) || []; } catch { copies = []; }
        spots.push({ kind: 'H', copies: (copies.length ? copies : [{ q: s.P }]).map((c) => ({ q: [c.q[0], c.q[1], c.q[2]] })) });
      }
    }
    return { fi, ink, kind: s0.kind, order: s0.order, spots };
  }).filter((v) => v.spots.length > 0);
  if (!voices.length) return none;
  let topo = '';
  try { topo = `${model.kind}:${sigText(model)}`; } catch { topo = String(model.kind); }
  const kLow = TAU / long;
  const set = {
    kind: K, key: domain.key || '', topo, drum: true, radius: jetRadius(domain), unit: found ? found.unit : Math.sqrt(area / Math.PI), step: found ? found.ripple : 0,
    area, lengths: [long, short], spot, speed, mass: Math.max(0, T.mass) * speed * kLow, grid: drumGrid(domain, short),
    voices, t: 0, fresh: true, events: null, jets: [], wells: [],
  };
  return carryDrum(prev, set);
}

/** A new set under a slider goes on from the old one's moment, on the old one's grid: the wave that is in the skin stays. */
export function carryDrum(prev, next) {
  if (prev && next && prev.drum && next.drum && prev.topo && prev.topo === next.topo && prev.voices.length === next.voices.length) {
    next.t = prev.t;
    next.fresh = prev.fresh;
    if (prev.grid > 0) next.grid = prev.grid;
  }
  return next;
}

/** The pitch (radians a second of the skin's own time) of the wave of number n, by Weyl's count. */
export function drumPitch(set, n) {
  const k = TAU / drumWave(set.area, n);
  return Math.hypot(set.speed * k, set.mass);
}

/**
 * What the drum is doing at its moment t: which voice has its turn, the part of the turn (`struck` or `bowed`),
 * the pitch, how fast the skin's time goes against the screen's (`haste`), its loss, how hard it is bowed, and how
 * much of the picture is there (`show`: a part comes in and goes out) and of which kind (`lock` 1: the bowed swing).
 */
export function partAt(set, t = null) {
  if (!set || !set.drum || !set.voices.length) return null;
  const T = DRUM_TUNE, ring = Math.max(0.5, T.ring), bow = Math.max(1, T.bow), turn = ring + bow;
  const at = Math.max(0, t === null ? set.t : t), i = Math.floor(at / turn), tau = at - i * turn;
  const voice = i % set.voices.length, n0 = Math.min(T.modes[0], T.modes[1]), n1 = Math.max(T.modes[0], T.modes[1]);
  const mid = drumPitch(set, Math.sqrt(n0 * n1));
  if (tau < ring) {
    const show = Math.min(smooth(tau / 0.15), smooth((ring - tau) / Math.max(0.05, T.out)));
    return { i, tau, voice, part: 'struck', n: 0, omega: mid, haste: 1, gamma: mid / Math.max(1, T.qRing), force: 0, lock: 0, show, turn };
  }
  const b = tau - ring, n = n0 + (n1 - n0) * (b / bow), omega = drumPitch(set, n);
  const show = Math.min(smooth((b - Math.max(0, T.wait)) / Math.max(0.05, T.in)), smooth((bow - b) / Math.max(0.05, T.out)));
  // (so hard that the skin's swing is about 1 at a pitch it rings at: the touch's share of the surface, times the swings it rings for)
  const force = (T.push * set.area * omega * omega) / (Math.PI * set.spot * set.spot * Math.max(1, T.qBow)) * smooth(b / 0.6);
  return { i, tau, voice, part: 'bowed', n, omega, haste: Math.max(1, T.haste), gamma: omega / Math.max(1, T.qBow), force, lock: 1, show, turn };
}

/**
 * The drum's clock goes on by dt seconds. What begins within them is kept for the engine's next step: a new turn
 * is a strike (the skin is level first), and the bowing begins with a new measure of the skin's swing.
 */
export function stepDrum(set, dt) {
  if (!set || !set.drum || !(dt > 0) || !set.voices.length) return set;
  const was = partAt(set, set.t);
  set.t += dt;
  const now = partAt(set, set.t);
  const strike = !!set.fresh || now.i !== was.i;
  set.events = { strike, bow: !strike && now.part === 'bowed' && was.part !== 'bowed' };
  set.fresh = false;
  return set;
}

/**
 * What the engine is handed for one picture: the voice and its touches, the skin's pace and loss, the push and
 * the strike, what is shown, and the two tones of the skin's ink (the voice's own) with the sand's colour. While a
 * turn's last figure goes out, the ink goes over to the next voice's, so no colour changes at once.
 * `tier`: the page's level of quality (the lower ones give the skin fewer steps); `lead`: a picture that opens
 * stopped, which is given more of them at once.
 */
export function drumFrame(set, { dark = true, tier = 0, lead = false } = {}) {
  const at = partAt(set);
  if (!at) return null;
  const T = DRUM_TUNE, v = set.voices[at.voice], ev = set.events || {}, ink = JET_INKS[v.ink];
  set.events = null;
  const most = (lead ? T.lead : T.steps) * (tier >= 2 ? 0.3 : tier >= 1 ? 0.6 : 1);
  let inkA = ink.a, inkB = ink.b;
  const over = set.voices.length > 1 ? smooth(1 - (at.turn - at.tau) / Math.max(0.05, T.out)) : 0;
  if (over > 0) {
    const next = JET_INKS[set.voices[(at.voice + 1) % set.voices.length].ink];
    inkA = mix3(ink.a, next.a, over); inkB = mix3(ink.b, next.b, over);
  }
  return {
    voice: at.voice, spots: v.spots, radius: set.spot,
    haste: at.haste, omega: at.omega, gamma: at.gamma, force: at.force,
    // (a strike: the skin is given a speed where it is touched, such that the wave that leaves is about 1 high)
    kick: ev.strike ? (2 * T.kick * set.speed) / set.spot : 0,
    wipe: !!ev.strike, fresh: [!!(ev.strike || ev.bow), !!ev.strike],
    lock: at.lock, show: at.show, slow: (TAU * set.t) / Math.max(0.2, T.period),
    inkA, inkB, sand: dark ? DRUM_SAND.night : DRUM_SAND.day,
    steps: Math.max(1, Math.round(most)),
    part: at.part, mode: at.n, turn: at.i,
  };
}

/** The skin's own numbers on this surface, as the engine takes them (fluidGL.setTuning({ drum })). */
export function drumEngine(set) {
  if (!set || !set.drum || !set.voices.length) return null;
  const T = DRUM_TUNE, n0 = Math.min(T.modes[0], T.modes[1]), n1 = Math.max(T.modes[0], T.modes[1]);
  const mid = drumPitch(set, Math.sqrt(n0 * n1));
  return {
    speed: set.speed, mass: set.mass, thick: Math.max(0, T.thick), grid: set.grid, steps: Math.max(1, Math.round(T.steps)),
    lockSwings: Math.max(0.5, T.swings), floor: clamp(T.floor, 0, 1), release: Math.max(0.1, T.release), memory: Math.max(1, T.memory),
    smooth: Math.max(0.01, T.smooth), hold: clamp(T.hold, 1e-4, 1), omegaRef: mid, takes: 3 * mid,
    gain: Math.max(0, T.gain), base: clamp(T.base, 0, 1), swing: clamp(T.swing, 0, 1), sand: clamp(T.sand, 0, 1), sandK: Math.max(1e-4, T.grain),
  };
}

/** The moment a print that opens stopped stands at: in its first voice's bowing, a figure of a few lines. */
export const drumStill = () => Math.max(0.5, DRUM_TUNE.ring) + clamp(DRUM_TUNE.still, 2, Math.max(2, DRUM_TUNE.bow - 2));

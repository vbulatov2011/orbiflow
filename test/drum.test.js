// drum.test.js — the Drum print (his ask of Sun 13 Dec 2026: "Implement mercator strip view for spherical and "drum"
// pattern everywhere"; the pitch he took it from: "The surface's standing waves as Chladni lines, and a struck wave
// that is really solved, so it interferes with itself coming round"). What is pure of it: on which surfaces it
// stands and where it is touched, the surface's own area and the pitches told from it, the grid of the skin and how
// long a step it bears, the turn of each voice, what the engine is handed for a picture, and how the page is wired.
// The skin itself is solved on the graphics card (drum-gl.js): the browser checks have that.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { buildDrum, carryDrum, stepDrum, partAt, drumFrame, drumEngine, drumStill, drumArea, drumWave, drumGrid, drumPitch, drumBox, DRUM_TUNE, DRUM_SAND, DRUM_SPOTS } from '../src/drum.js';
import { drumStiffness, drumSteps, DRUM_STEP_ROOM } from '../src/drum-gl.js';
import { MAX_DRUM_SPOTS, MAX_DRUM_SPOTS_S, MAX_DRUM_TIPS, DRUM_STEP_FS, DRUM_MEAN_FS, DRUM_SHOWN_FS, DRUM_PAINT_FS, DRUM_TIP_TAKES, DRUM_FLARE_TAKES } from '../src/drum-shaders.js';
import { buildFluidDomain } from '../src/fluid-domain.js';
import { makeModel, parseSignature, piecesOf, cutsOf } from '../src/model.js';
import { JET_INKS } from '../src/jets.js';
import { fullAddress, lookOf } from '../src/page-address.js';
import { build } from '../src/figure.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const TAU = 2 * Math.PI;

const made = new Map();
/** A surface, the fluid's ground of it and its drum (made once: the tests change a copy). */
const setOf = (sig) => {
  if (!made.has(sig)) { const m = makeModel(parseSignature(sig)), d = buildFluidDomain(m); made.set(sig, { m, d, set: buildDrum(m, d) }); }
  const got = made.get(sig);
  return { m: got.m, d: got.d, set: { ...got.set, t: 0, fresh: true, events: null } };
};
const near = (a, b, eps, what) => assert.ok(Math.abs(a - b) <= eps, `${what}: ${a} against ${b}`);

// Every kind of surface the page has: closed hyperbolic ones with cone points, mirrors, crosscaps and handles; ones
// with cusps and with funnels; the seventeen wallpapers' kinds, friezes and rosettes; and the balls.
const SURFACES = ['237', '2223', '3333', '*237', '3*4', '23i', 'iii', '*i23', 'o33', 'o2', 'oo', 'ooo', 'f33', 'fff', '2x3', '2222', '442', '632', '*632', '4*2', '22*', '**', 'xx', 'o', '22i', 'ii', '5.', '*5.', '3.', '532', '*532', '*432', '222', '3*', '*', 'x', '22', '1'];
const BALLS = SURFACES.filter((s) => setOf(s).d.kind === 'S');

test('every surface has a drum: voices at its special places, each with room in the shader, and the skin\'s measures', () => {
  for (const sig of SURFACES) {
    const { d, set } = setOf(sig), K = set.kind;
    assert.equal(K, d.kind, `${sig}: the ground's geometry`);
    assert.ok(set.drum === true && !set.waves, `${sig}: a drum, and not the Ripples' set (their renderer never takes it)`);
    assert.deepEqual(set.jets, []); assert.deepEqual(set.wells, []);
    assert.ok(set.voices.length >= 1, `${sig} has a voice`);
    assert.ok(set.area > 0 && Number.isFinite(set.area), `${sig}: its area ${set.area}`);
    assert.ok(set.lengths[0] > set.lengths[1] && set.lengths[1] > 0, `${sig}: its longest bowed wave is longer than its shortest`);
    assert.ok(set.spot > 0 && set.spot < set.lengths[1] && set.speed > 0 && set.mass >= 0 && [set.spot, set.speed, set.mass, set.radius, set.unit].every(Number.isFinite), `${sig}: the touch is smaller than the shortest wave, and its measures are numbers`);
    assert.ok(Number.isInteger(set.grid) && set.grid > 0, `${sig}: a grid of ${set.grid}`);
    const fis = set.voices.map((v) => v.fi);
    assert.deepEqual(fis, [...fis].sort((a, b) => a - b), `${sig}: the voices in the page's order of the features`);
    assert.equal(new Set(fis).size, fis.length, `${sig}: one voice to a feature`);
    for (const v of set.voices) {
      assert.ok(Number.isInteger(v.ink) && v.ink >= 0 && v.ink < JET_INKS.length, `${sig}: an ink of the Jets' own`);
      assert.ok(v.spots.length >= 1, `${sig}: voice ${v.fi} is touched somewhere`);
      let places = 0;
      for (const sp of v.spots) {
        assert.equal(sp.kind, K);
        if (K === 'E') {
          places++;
          assert.ok(sp.uv.every(Number.isFinite), `${sig}: a place of the cell`);
        } else {
          assert.ok(sp.copies.length >= 1, `${sig}: a touch has a place`);
          places += sp.copies.length;
          for (const c of sp.copies) {
            assert.ok(c.q.every(Number.isFinite), `${sig}: a finite place`);
            if (K === 'S') near(Math.hypot(...c.q), 1, 1e-9, `${sig}: on the ball`);
            else near(c.q[2] * c.q[2] - c.q[0] * c.q[0] - c.q[1] * c.q[1], 1, 1e-6 * c.q[2] * c.q[2], `${sig}: on the hyperboloid`);
          }
        }
      }
      assert.ok(places <= (K === 'S' ? MAX_DRUM_SPOTS_S : MAX_DRUM_SPOTS), `${sig}: voice ${v.fi} is told at ${places} places, and the shader has room for them`);
    }
  }
  assert.ok(DRUM_SPOTS.flat <= MAX_DRUM_SPOTS && DRUM_SPOTS.ball <= MAX_DRUM_SPOTS_S);
  // (no model, a ground of another kind, a bad orbifold: a set with no voice, which the loop does not run)
  for (const none of [buildDrum(null, null), buildDrum(setOf('237').m, null), buildDrum({ kind: 'B' }, setOf('237').d)]) {
    assert.ok(none.drum === true && none.voices.length === 0 && partAt(none) === null && drumFrame(none) === null && drumEngine(none) === null);
  }
});

test('on a ball what is done at a place is done at every image of it, each once: the wave has the surface\'s symmetries', () => {
  for (const sig of BALLS) {
    const { d, set } = setOf(sig), G = Array.isArray(d.group) && d.group.length ? d.group : [[1, 0, 0, 0, 1, 0, 0, 0, 1]];
    const ap = (g, p) => [g[0] * p[0] + g[1] * p[1] + g[2] * p[2], g[3] * p[0] + g[4] * p[1] + g[5] * p[2], g[6] * p[0] + g[7] * p[1] + g[8] * p[2]];
    const same = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2] > 1 - 1e-7;
    for (const v of set.voices) for (const sp of v.spots) {
      for (let i = 0; i < sp.copies.length; i++) for (let j = 0; j < i; j++) assert.ok(!same(sp.copies[i].q, sp.copies[j].q), `${sig}: no place twice`);
      for (const c of sp.copies) for (const g of G) assert.ok(sp.copies.some((o) => same(o.q, ap(g, c.q))), `${sig}: the image of a touched place is touched`);
    }
  }
});

test('the area is the surface\'s own: −2πχ of a hyperbolic one, the ball over its symmetries, the cell over its turns and flips', () => {
  const A = (sig) => { const { m, d } = setOf(sig); return drumArea(m, d); };
  // (χ of 237 is 2 − 1/2 − 2/3 − 6/7 = −1/42; a mirror halves it; a handle is −2, a cusp −1 each of three)
  near(A('237'), TAU / 42, 1e-9, '237');
  near(A('*237'), TAU / 84, 1e-9, '*237');
  near(A('oo'), 2 * TAU, 1e-9, 'oo, the surface of two handles');
  near(A('iii'), TAU, 1e-9, 'iii, the pair of pants with three cusps');
  near(A('23i'), TAU / 6, 1e-9, '23∞');
  near(A('532'), (2 * TAU) / 60, 1e-12, '532');
  near(A('*532'), (2 * TAU) / 120, 1e-12, '*532');
  near(A('1'), 2 * TAU, 1e-12, 'the whole ball');
  near(A('x'), TAU, 1e-12, 'the projective plane');
  // (a flat one: its cell over the symmetries that are not slides)
  for (const [sig, n] of [['o', 1], ['2222', 2], ['442', 4], ['632', 6], ['*632', 12], ['4*2', 8], ['22*', 4], ['**', 2], ['xx', 2]]) {
    const { d } = setOf(sig), cell = Math.abs(d.e1[0] * d.e2[1] - d.e1[1] * d.e2[0]);
    near(A(sig) * n, cell, 1e-9 * cell, `${sig}: ${n} pieces to a cell`);
  }
  // (a rosette: the disc inside its rim over its turns, and its flips where it has a mirror)
  near(A('5.') / A('*5.'), 2, 1e-9, 'a rosette with a mirror has half the piece');
  near(A('3.') / A('5.'), 5 / 3, 1e-9, 'and one of fewer turns a larger one');
  // (a surface that is all funnel has no body, and is given a pair of pants' room)
  assert.ok(A('fff') > 0 && Number.isFinite(A('fff')));
  assert.equal(drumArea(setOf('237').m, null), 0);
});

test('Weyl: a surface\'s N-th standing wave has the length √(πA/N), so every surface comes to its figures at the same pitches', () => {
  near(drumWave(4 * Math.PI, 1), 2 * Math.PI, 1e-12, 'the whole ball\'s first wave goes once round it');
  for (const n of [1, 2, 5, 10]) near(n * drumWave(3.7, n) ** 2, Math.PI * 3.7, 1e-12, `the count below the ${n}-th`);
  const T = DRUM_TUNE, n0 = Math.min(...T.modes), n1 = Math.max(...T.modes);
  const first = setOf(SURFACES[0]).set;
  for (const sig of SURFACES) {
    const { set } = setOf(sig);
    near(set.lengths[0], drumWave(set.area, n0), 1e-12, `${sig}: its longest bowed wave`);
    near(set.lengths[1], drumWave(set.area, n1), 1e-12, `${sig}: its shortest`);
    // (the wave between the two takes `period` seconds a swing on the screen, mass apart: the speed says so)
    near((TAU * set.speed) / Math.sqrt(set.lengths[0] * set.lengths[1]), TAU / T.period, 1e-9, `${sig}: the middle wave's pitch`);
    for (const n of [n0, 2.5, 6, n1]) near(drumPitch(set, n) / drumPitch(first, n), 1, 1e-9, `${sig}: the pitch of its ${n}-th wave is every surface's`);
    assert.ok(drumPitch(set, n1) > drumPitch(set, n0), `${sig}: a shorter wave is a higher pitch`);
    near(set.spot, T.spot * set.lengths[1], 1e-12, `${sig}: the touch is a part of the shortest wave`);
  }
});

test('the grid has enough cells to the shortest wave where it is coarsest, within its bounds, and is one the fold is baked at', () => {
  const T = DRUM_TUNE;
  for (const sig of SURFACES) {
    const { d, set } = setOf(sig), ball = d.kind === 'S', [lo, hi] = ball ? T.ball : T.grid, step = ball ? 16 : 32;
    assert.ok(set.grid >= lo && set.grid <= hi && set.grid % step === 0, `${sig}: ${set.grid} in ${lo}..${hi} by ${step}`);
    assert.equal(set.grid, drumGrid(d, set.lengths[1]), `${sig}: told from its shortest wave`);
    // (a finer wave never has a coarser grid)
    let last = 0;
    for (const w of [8, 2, 0.5, 0.1, 0.02]) { const g = drumGrid(d, w * set.lengths[1]); assert.ok(g >= lo && g <= hi); if (last) assert.ok(g >= last, `${sig}: a shorter wave, no coarser grid`); last = g; }
    if (set.grid < hi) {
      // (the widest cell the grid has: a cube's face at its middle, a cell's longer side, the box's far side by the disc's measure there)
      const box = drumBox(d), open = !!(d.hasIdeal || d.hasFunnel || (d.cusps && d.cusps.length));
      const widest = ball ? 2 / set.grid
        : d.kind === 'E' ? Math.max(Math.hypot(...d.e1), Math.hypot(...d.e2)) / set.grid
        : ((2 * Math.max(box.hx, box.hy)) / set.grid) * (2 / (1 - (open ? 0.8 : Math.min(0.9, (d.rMaxP > 0 ? d.rMaxP : 0.95) ** 2))));
      assert.ok(set.lengths[1] / widest >= T.cells - 1e-9, `${sig}: ${(set.lengths[1] / widest).toFixed(1)} cells to its shortest wave`);
    }
  }
});

// One step of the skin, for one of the grid's own waves (−Δ of it is K times it): v += dt (−a u − b v), then u += dt v,
// with a = c² K + κ² and b = ν K. The step is stable while dt² a + 2 dt b ≤ 4, and no further.
const growth = (dt, a, b) => {
  const m = [[1 - dt * dt * a, dt * (1 - dt * b)], [-dt * a, 1 - dt * b]], tr = m[0][0] + m[1][1], det = m[0][0] * m[1][1] - m[0][1] * m[1][0], disc = tr * tr - 4 * det;
  return disc >= 0 ? Math.max(Math.abs(0.5 * (tr + Math.sqrt(disc))), Math.abs(0.5 * (tr - Math.sqrt(disc)))) : Math.sqrt(Math.max(0, det));
};

test('a step of the skin is stable up to dt²(c²·kap + κ²) + 2·dt·ν·kap = 4 and no further, and the engine keeps well inside it', () => {
  assert.ok(DRUM_STEP_ROOM > 0 && DRUM_STEP_ROOM < 4);
  for (const [a, b] of [[1, 0], [50, 0], [3, 0.7], [900, 4], [0.2, 0.01], [40, 12]]) {
    const edge = (-b + Math.sqrt(b * b + 4 * a)) / a;               // (dt² a + 2 dt b = 4)
    assert.ok(growth(0.999 * edge, a, b) <= 1 + 1e-9, `a ${a}, b ${b}: just inside, nothing grows`);
    assert.ok(growth(1.02 * edge, a, b) > 1 + 1e-4, `a ${a}, b ${b}: just outside, it grows`);
    const room = (-b + Math.sqrt(b * b + a * DRUM_STEP_ROOM)) / a;  // (… = DRUM_STEP_ROOM)
    assert.ok(growth(room, a, b) <= 1 + 1e-12 && room < edge);
  }
});

test('on every surface the skin\'s steps are stable, as few as that allows, and where there are too few the skin\'s time goes slower', () => {
  const T = DRUM_TUNE;
  for (const sig of SURFACES) {
    const { d, set } = setOf(sig), E = drumEngine(set), stiff = drumStiffness(d, drumBox(d), set.grid);
    assert.ok(stiff.kap > 0 && stiff.h > 0 && [stiff.kap, stiff.h, ...stiff.cell, ...stiff.G].every(Number.isFinite), `${sig}: how stiff its grid is`);
    const nu = E.thick * E.speed * stiff.h, a = E.speed * E.speed * stiff.kap + E.mass * E.mass, b = nu * stiff.kap;
    for (const [part, haste] of [['struck', 1], ['bowed', T.haste]]) {
      for (const cap of [T.steps, Math.round(0.3 * T.steps), T.lead]) {
        const span = haste / 60, { n, dt } = drumSteps(span, E.speed, E.mass, E.thick, stiff, cap), used = dt * dt * a + 2 * dt * b;
        assert.ok(Number.isInteger(n) && n >= 1 && n <= cap && dt > 0, `${sig} ${part}: ${n} steps of ${dt}`);
        assert.ok(used <= DRUM_STEP_ROOM * (1 + 1e-9), `${sig} ${part}: a step uses ${used.toFixed(3)} of the 4`);
        // (the grid's every wave: from the longest to the stiffest)
        for (const part of [1e-4, 0.01, 0.3, 1]) assert.ok(growth(dt, E.speed * E.speed * part * stiff.kap + E.mass * E.mass, nu * part * stiff.kap) <= 1 + 1e-9, `${sig}: nothing grows`);
        assert.ok(n * dt <= span * (1 + 1e-9), `${sig} ${part}: the skin is never ahead of its time`);
        if (n < cap) {
          near(n * dt, span, 1e-12 * span + 1e-15, `${sig} ${part}: with steps to spare the skin keeps its time`);
          if (n > 1) { const longer = span / (n - 1); assert.ok(longer * longer * a + 2 * longer * b > DRUM_STEP_ROOM, `${sig} ${part}: one step fewer would not be stable`); }
        } else if (n * dt < span * (1 - 1e-9)) {
          near(used, DRUM_STEP_ROOM, 1e-6, `${sig} ${part}: where the skin's time goes slower, each step is as long as is stable`);
        }
      }
    }
    // (a struck skin, seen at its own speed, keeps its time on every surface)
    const ring = drumSteps(1 / 60, E.speed, E.mass, E.thick, stiff, T.steps);
    near(ring.n * ring.dt, 1 / 60, 1e-12, `${sig}: the struck wave goes at its own speed`);
  }
  assert.deepEqual(drumSteps(0, 1, 0, 0, { kap: 1, h: 1 }, 10), { n: 0, dt: 0 });
});

test('the turn: a voice is struck, then bowed up through the surface\'s pitches, then the next voice, and round again', () => {
  const T = DRUM_TUNE, turn = T.ring + T.bow;
  for (const sig of ['*237', '2223', '632', '532', 'o', '1']) {
    const { set } = setOf(sig), n = set.voices.length;
    for (let i = 0; i < 2 * n + 1; i++) {
      const a = partAt(set, i * turn + 0.5 * T.ring), b0 = partAt(set, i * turn + T.ring + 1e-6), b1 = partAt(set, (i + 1) * turn - 1e-6), mid = partAt(set, i * turn + T.ring + 0.5 * T.bow);
      assert.equal(a.voice, i % n, `${sig}: turn ${i} is voice ${i % n}'s`);
      assert.ok(a.part === 'struck' && a.haste === 1 && a.lock === 0 && a.force === 0 && a.i === i, `${sig}: struck, seen at its own speed, nothing pushed`);
      near(a.omega / a.gamma, T.qRing, 1e-9, `${sig}: it rings for ${T.qRing} swings`);
      assert.ok(b0.part === 'bowed' && b1.part === 'bowed' && b0.voice === i % n && b1.voice === i % n);
      near(b0.n, Math.min(...T.modes), 1e-5, `${sig}: the bow begins at the first pitch`);
      near(b1.n, Math.max(...T.modes), 1e-5, `${sig}: and ends at the last`);
      assert.ok(mid.n > b0.n && mid.n < b1.n && mid.omega > b0.omega && mid.omega < b1.omega, `${sig}: the pitch rises all the way`);
      near(mid.omega, drumPitch(set, mid.n), 1e-12, `${sig}: the pitch of the wave of that number`);
      assert.ok(mid.haste === T.haste && mid.lock === 1 && mid.force > 0 && Number.isFinite(mid.force), `${sig}: bowed, solved ${T.haste} times faster than it is shown`);
      near(mid.omega / mid.gamma, T.qBow, 1e-9, `${sig}: a bowed skin rings for ${T.qBow} swings`);
      assert.ok(b0.force >= 0 && b0.force < 1e-6 * mid.force, `${sig}: the bow is laid on, not struck on`);
      assert.equal(mid.turn, turn);
    }
    assert.equal(partAt(set, -3).tau, 0, 'no moment before the first');
    assert.equal(partAt(set).tau, 0, 'a new set stands at its first strike');
  }
});

test('nothing comes or goes at a stroke: a part\'s picture comes in and goes out, and the ink goes over to the next voice\'s', () => {
  const T = DRUM_TUNE, turn = T.ring + T.bow, h = 1 / 240;
  for (const sig of ['*237', '2223', '532', 'o']) {
    const { set } = setOf(sig), n = set.voices.length;
    let last = null, most = 0, full = 0;
    for (let t = 0; t < (n + 1) * turn; t += h) {
      set.t = t;
      const at = partAt(set), fr = drumFrame(set, {});
      assert.ok(at.show >= 0 && at.show <= 1 && fr.show === at.show && fr.lock === at.lock);
      if (at.show === 1) full++;
      if (last) {
        most = Math.max(most, Math.abs(at.show - last.show));
        // (where the kind of picture changes, struck to bowed and back, nothing of it is there)
        if (at.lock !== last.lock || at.voice !== last.voice) assert.ok(at.show < 0.02 && last.show < 0.02, `${sig}: at ${t.toFixed(3)} the picture changes kind while it shows ${Math.max(at.show, last.show).toFixed(3)}`);
        for (const k of ['inkA', 'inkB']) for (let c = 0; c < 3; c++) assert.ok(Math.abs(fr[k][c] - last.fr[k][c]) < 0.03, `${sig}: at ${t.toFixed(3)} the ink changes by ${Math.abs(fr[k][c] - last.fr[k][c]).toFixed(3)} in a frame`);
      }
      last = { show: at.show, lock: at.lock, voice: at.voice, fr };
    }
    assert.ok(most < 0.06, `${sig}: the picture comes and goes by ${most.toFixed(3)} a frame at most`);
    assert.ok(full * h > 0.6 * (n + 1) * turn, `${sig}: and is all there for most of the time (${(full * h).toFixed(1)} s)`);
    // (through all but the end of a turn the ink is the voice's own; one voice alone has one ink throughout)
    set.t = 0.5 * turn;
    const own = JET_INKS[set.voices[0].ink];
    assert.deepEqual(drumFrame(set, {}).inkA, own.a); assert.deepEqual(drumFrame(set, {}).inkB, own.b);
    set.t = turn - 1e-9;
    const end = drumFrame(set, {}), next = JET_INKS[set.voices[1 % n].ink];
    for (let c = 0; c < 3; c++) { near(end.inkA[c], next.a[c], 1e-6, `${sig}: at a turn's end the ink is the next voice's`); near(end.inkB[c], next.b[c], 1e-6, sig); }
  }
  assert.deepEqual(drumFrame(setOf('*237').set, { dark: true }).sand, DRUM_SAND.night);
  assert.deepEqual(drumFrame(setOf('*237').set, { dark: false }).sand, DRUM_SAND.day);
});

test('a strike is told once, on a level skin, and the bowing begins with a new measure of the skin\'s swing', () => {
  const T = DRUM_TUNE, turn = T.ring + T.bow, dt = 1 / 60;
  const { set } = setOf('*237');
  let strikes = 0, bows = 0, frames = 0;
  for (let t = 0; t < 2.5 * turn; t += dt) {
    stepDrum(set, dt);
    const ev = { ...set.events }, was = partAt(set), fr = drumFrame(set, {});
    assert.equal(set.events, null, 'what began is handed over once');
    frames++;
    if (ev.strike) {
      strikes++;
      assert.ok(fr.wipe === true && fr.kick > 0 && Number.isFinite(fr.kick) && fr.fresh[0] && fr.fresh[1], 'a strike: the skin is level first, and both measures begin again');
      assert.ok(was.part === 'struck' && was.tau < 2 * dt, 'at the turn\'s first moment');
    } else {
      assert.ok(fr.wipe === false && fr.kick === 0, 'no strike between them');
      if (ev.bow) { bows++; assert.ok(fr.fresh[0] && !fr.fresh[1] && was.part === 'bowed', 'the bow: the swing is measured anew, the skin left as it is'); }
      else assert.deepEqual(fr.fresh, [false, false]);
    }
    assert.ok(fr.spots === set.voices[was.voice].spots && fr.radius === set.spot && fr.steps >= 1 && [fr.haste, fr.omega, fr.gamma, fr.force, fr.slow, fr.mode].every(Number.isFinite));
  }
  assert.equal(strikes, 3, 'one strike a turn, the first at the first step');
  assert.equal(bows, 3, 'and one beginning of the bow');
  assert.ok(frames > 5000);
  // (the picture of a second frame of the same step has no strike in it)
  const twice = setOf('632').set;
  stepDrum(twice, dt);
  assert.ok(drumFrame(twice, {}).kick > 0);
  assert.equal(drumFrame(twice, {}).kick, 0);
  // (a set that is not new is not struck by its first step)
  const on = setOf('632').set; on.fresh = false; on.t = 3;
  stepDrum(on, dt);
  assert.equal(drumFrame(on, {}).kick, 0);
  assert.equal(stepDrum(null, dt), null);
});

test('a lower tier gives the skin fewer steps a picture, and a picture that opens stopped more of them', () => {
  const { set } = setOf('*237'), T = DRUM_TUNE;
  assert.equal(drumFrame(set, { tier: 0 }).steps, T.steps);
  assert.ok(drumFrame(set, { tier: 1 }).steps < T.steps && drumFrame(set, { tier: 2 }).steps < drumFrame(set, { tier: 1 }).steps && drumFrame(set, { tier: 2 }).steps >= 1);
  assert.equal(drumFrame(set, { lead: true }).steps, T.lead);
  assert.ok(drumFrame(set, { lead: true, tier: 2 }).steps < T.lead);
});

test('a new set under a slider goes on from the old one\'s moment, on its grid; another surface\'s begins anew', () => {
  const { m, d, set } = setOf('3333');
  set.t = 17.25; set.fresh = false; set.grid = 160;
  const next = buildDrum(m, d, null, set);
  assert.ok(next !== set && next.t === 17.25 && next.fresh === false && next.grid === 160, 'the wave that is in the skin stays');
  const other = setOf('237').set;
  carryDrum(set, other);
  assert.ok(other.t === 0 && other.fresh === true && other.grid === setOf('237').set.grid, 'a surface of another kind is struck anew, on its own grid');
  assert.equal(carryDrum(null, other), other);
  // (the Jets' set is not a drum's)
  assert.equal(carryDrum({ topo: other.topo, voices: other.voices, t: 9, grid: 96 }, other).t, 0);
});

test('a print that opens stopped stands in its first voice\'s bowing, at a figure of a few lines that is all there', () => {
  const T = DRUM_TUNE;
  for (const sig of SURFACES) {
    const { set } = setOf(sig), at = partAt(set, drumStill());
    assert.ok(at.part === 'bowed' && at.voice === 0 && at.show === 1 && at.lock === 1, `${sig}: ${at.part}, shown ${at.show}`);
    assert.ok(at.n > Math.min(...T.modes) + 1 && at.n < Math.max(...T.modes), `${sig}: at the ${at.n.toFixed(1)}-th wave`);
  }
});

test('the engine is told the skin\'s own numbers, and the shaders are the ones it runs', () => {
  const { set } = setOf('*237'), E = drumEngine(set), T = DRUM_TUNE;
  assert.ok(E.speed === set.speed && E.mass === set.mass && E.grid === set.grid && E.steps === T.steps);
  near(E.omegaRef, drumPitch(set, Math.sqrt(T.modes[0] * T.modes[1])), 1e-12, 'the middle pitch');
  assert.ok(E.takes > 0 && E.hold > 0 && E.hold <= 1 && E.floor >= 0 && E.floor <= 1 && E.sand <= 1 && E.sandK > 0 && E.lockSwings >= 0.5 && E.release > 0 && E.memory >= 1 && E.smooth > 0);
  const gl = read('src/drum-gl.js');
  // (the picture of the skin's means has four texels: the bowed swing, the motion, the swing's own phase, the skin's bob)
  assert.ok(gl.includes('const MEANS = 4;') && DRUM_MEAN_FS.includes('which == 2') && DRUM_MEAN_FS.includes('which == 3'));
  assert.ok(DRUM_SHOWN_FS.includes('uHold') && gl.includes('uHold'), 'a struck wave is drawn against the motion there is now');
  // (a cusp and a funnel take the wave up before the grid's end, and the rosette's rim is held: nothing comes back from an open end)
  assert.ok(DRUM_STEP_FS.includes('uTip[') && DRUM_TIP_TAKES[0] < DRUM_TIP_TAKES[1] && DRUM_FLARE_TAKES[0] < DRUM_FLARE_TAKES[1] && DRUM_FLARE_TAKES[1] < 1 && MAX_DRUM_TIPS >= 6);
  assert.ok(DRUM_PAINT_FS.includes('uSandCol') && DRUM_PAINT_FS.includes('uInkA') && DRUM_PAINT_FS.includes('uInkB'));
  // (nothing of the skin is read back to the page but by a check's own asking)
  assert.equal((gl.match(/gl\.readPixels\(/g) || []).length, 1, 'one reading, the probe\'s');
  assert.ok(gl.includes('function readMeans(gl, fbo)') && (gl.match(/function probe\(\) \{[^}]*return readMeans\(gl, mean\.read\.fbo\);/g) || []).length === 2, 'and it is asked for by name, of either skin');
});

test('the page lists the Drum at the foot of its prints, the fluid\'s loop runs it as a programme on the engine, and an address names it', () => {
  const js = read('src/page.js'), loop = read('src/fluid-loop.js'), html = read('src/page.template.html'), log = read('src/skip-log-format.js');
  assert.ok(js.includes("'fluid', 'jets', 'waves', 'drum', 'clocks'];"), 'a print of the page');
  assert.match(html, /<button class="print-opt"[^>]*data-print="drum"[^>]*>.*<span class="print-name">Drum<\/span><\/button>/, 'in the list of prints, by its name');
  assert.ok(html.indexOf('data-print="drum"') > html.indexOf('data-print="clocks"') && html.indexOf('data-print="drum"') < html.indexOf('id="print-visc"'), 'at its foot, before what tunes a print');
  // (a name, and no description: principle 9)
  assert.doesNotMatch(html.slice(html.indexOf('data-print="drum"') - 120, html.indexOf('data-print="drum"') + 200).split('</button>')[0].split('<button').pop(), /title=/, 'no words under the name');
  assert.ok(js.includes("const isDrumPrint = (kind) => kind === 'drum';") && js.includes("const jetsLike = (kind) => kind === 'jets' || isWavesPrint(kind) || isDrumPrint(kind);"), 'it has the Jets\' place on the page');
  assert.ok(js.includes("getProgramme: () => (isWavesPrint(print.kind) ? 'waves' : isDrumPrint(print.kind) ? 'drum' : 'jets'),"));
  assert.ok(loop.includes("const isDrum = () => typeof deps.getProgramme === 'function' && deps.getProgramme() === 'drum';"));
  assert.ok(loop.includes('const pencilHere = () => !isWaves() && !isDrum();'), 'no pencil: its ink is the skin\'s height');
  assert.ok(loop.includes('if (!drumHeld) stepDrum(jetSet, dt);') && loop.includes('fluidGL.setDrumFrame(drumFrame(jetSet, drumLookNow()));'), 'its clock goes on, and the engine is told what the skin is asked for');
  assert.ok(loop.includes('drum: isDrum() && jetSet && jetSet.drum ? drumEngine(jetSet) : null,'), 'the engine has the skin\'s numbers from its set');
  assert.ok(loop.includes("programme: jetSet.waves ? 'waves' : jetSet.drum ? 'drum' : 'jets'"));
  assert.match(log, /AMBIENT_PRINT_RE = \/\^\(\?:fluid\|jets\|waves\|drum\|geodesics\)\$\/i;/, 'the skips of a print that moves by itself are told as such');

  const m = makeModel(parseSignature('3333'));
  const viewOf = () => ({ orders: m.st.orders, pieces: piecesOf(m), cuts: cutsOf(m) });
  const base = {
    m, viewOf, fresh: { key: '', v: '', g: '' }, L: build(viewOf()), chartKind: 'disc', sphereChart: 'globe', activeEuclidChart: 'plane',
    opensIn: () => 'plane', print: { kind: 'drum', theta: [0, 0, 0, 0] }, marksOn: false, marksDefault: false,
    jetsLook: 'glow', jetsViscosity: 0.25, jetsMultiscale: true, waveInks: 'kind', patZoom: 1, stageView: { az: 0, el: 0, zoom: 1, roll: 0 }, eye0: { az: 0, el: 0, zoom: 1, roll: 0 },
    sel: [], mainTab: 'pattern', defaultTabOf: () => 'pattern', decomposing: false, aboutToken: '', toyAsked: false, toy: false,
    zipPos: null, unfPos: null, playPath: null, isPlayingGo: false,
  };
  const a = fullAddress(base);
  assert.match(a, /(^|&)print=drum(&|$)/, a);
  assert.doesNotMatch(a, /(^|&)(visc|multi|jets|inks|time|marks)=/, 'and nothing of the Jets\' settings, nor of its own while it is as it opens');
  const opts = { prints: ['jets', 'chain', 'waves', 'drum'], eye0: { az: 0, el: 0, zoom: 1, roll: 0 }, flatChartOf: () => 'plane', clampPatZoom: (z) => z, defaultTabOf: () => 'pattern' };
  const look = lookOf('#' + a, m, opts);
  assert.equal(look.named, true); assert.equal(look.print, 'drum');
  // (a stopped Drum's address says the moment it stands at, and opens there)
  const stopped = fullAddress({ ...base, printPaused: true, printTime: 25 });
  assert.match(stopped, /(^|&)time=25(&|$)/, stopped);
  const back = lookOf('#' + stopped, m, opts);
  assert.equal(back.print, 'drum'); assert.equal(back.printTime, 25);
});

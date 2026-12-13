// The Draw print's moving things (src/draw-motion.js) and the drawing itself (src/draw-model.js), without a screen.
//
// His words (typed Sat 12 Dec 2026): "I should be able to deploy some common animating elements, like spinning
// wheels, or also maybe cannons which shoot balls in some directions … Without constraints, the animation can just
// continue symmetrically without looping, but once I start adding constraints, looping kicks in … there is an extra
// button called 'Solve,' which does the Newton steps and solves for the orbit. Until then, it just shows something
// approximate."
//
// THE LAW the print is held to is the Clocks' own, for a moving thing: what a copy of the value v shows at the time
// t is what the home copy showed the part τ(v) of the period earlier. The view draws by it (draw-view.js); here the
// parts it is made of are checked: the folded way of a ball, the times, and that a solved cannon's ball comes in at
// a copy of the cannon, along its aim, at the moment that copy fires.
import test from 'node:test';
import assert from 'node:assert/strict';

import { apply3 } from '../src/tc-group.js';
import { fixPoint, fixDir, dist, step, turned, someDir, inPiece, alongFlight, angleTo } from '../src/draw-geom.js';
import {
  DRAW_PERIOD, copyTime, wheelTurn, wheelSeam, closeWheel, cannonWay, ballsAt, ringsAt, strokeWay, beadsAt, alongStroke, closing, solveCannon, gapsOf,
} from '../src/draw-motion.js';
import {
  createDrawing, makeStroke, makeElement, addItem, replaceItem, removeItems, undo, redo, canUndo, canRedo, clearDrawing, hitItems, revalue, reachFrom,
  packDrawing, unpackDrawing, thinLine, starterDrawing, strokeLength,
} from '../src/draw-model.js';
import { lay, SURFACES, rnd } from './_draw-helpers.js';

const T = DRAW_PERIOD;
const close = (a, b, tol, what) => assert.ok(Math.abs(a - b) <= tol, `${what}: ${a} against ${b}`);

test('the time a copy shows: the home copy\'s, its part of the period earlier; in a loop within the period', () => {
  close(copyTime(10, 0, T, false), 10, 0, 'the home copy, free');
  close(copyTime(10, 1 / 3, T, false), 10 - T / 3, 1e-12, 'a third of a period earlier');
  for (const t of [0, 0.3, 5.9, 6, 6.1, 100.25, -2.5]) for (const tau of [0, 0.25, 0.5, 2 / 3]) {
    const u = copyTime(t, tau, T, true);
    assert.ok(u >= 0 && u < T, `in a loop the time lies within the period (${u})`);
    close(((t - tau * T - u) / T) - Math.round((t - tau * T - u) / T), 0, 1e-9, 'and differs from the free time by whole periods');
  }
});

test('a wheel: its turn, its seam in a loop, and the nearest speed that closes', () => {
  const w = { type: 'wheel', n: 5, speed: 1, phase: 0.1, r: 0.3 };
  close(wheelTurn(w, 0, T), 2 * Math.PI * 0.1, 1e-12, 'its turn at the start');
  close(wheelTurn(w, T, T) - wheelTurn(w, 0, T), 2 * Math.PI, 1e-12, 'one turn a period');
  close(wheelSeam(w), 0, 1e-12, 'a whole turn a period closes');
  close(wheelSeam({ ...w, speed: 0.4 }), 0, 1e-12, 'and so do two spokes of five (the wheel looks the same a spoke on)');
  assert.ok(Math.abs(wheelSeam({ ...w, speed: 0.47 })) > 0.05, 'a speed between does not');
  for (const sp of [0.47, -1.33, 2.02, 0.01, -0.02, 7.49]) {
    const c = closeWheel({ ...w, speed: sp });
    close(wheelSeam(c), 0, 1e-12, `closed from ${sp}`);
    assert.ok(Math.abs(c.speed - sp) <= 0.5 / w.n + 1e-12 || Math.abs(sp) < 0.5 / w.n, `the nearest such speed (${c.speed} from ${sp})`);
    assert.ok(c.speed !== 0 && Math.sign(c.speed) === Math.sign(sp), 'a wheel that turned still turns, the same way');
  }
  assert.equal(closeWheel({ ...w, speed: 0 }).speed, 0, 'a wheel that stood stands');
});

test('a cannon\'s balls: one every n-th of a period, each for its life, the same picture a period later', () => {
  const { set } = lay('*442');
  const el = { type: 'cannon', q: fixPoint('E', set.p0), dir: [1, 0, 0], n: 3, speed: 2, life: 1.5, phase: 0.25, r: 0.05 };
  const way = cannonWay(set, el, T);
  close(way.len, 3, 1e-12, 'the way is a ball\'s speed times its life');
  close(way.every, T / 3, 1e-12, 'a ball every third of a period');
  for (const u of [0, 0.4, 1.7, 5.99, 6.3, 20.1]) {
    const b = ballsAt(el, way, u);
    // a life of a period and a half at three balls a period: four or five in the air
    assert.ok(b.length === 4 || b.length === 5, `${b.length} balls in the air at ${u}`);
    for (const x of b) { assert.ok(x.k >= 0 && x.k < 1 && x.s >= 0 && x.s <= way.len, 'each within its life and its way'); close(x.s, way.len * x.k, 1e-9, 'as far along as its life has gone'); }
    for (let i = 1; i < b.length; i++) close(b[i - 1].k - b[i].k, (T / 3) / way.life, 1e-9, 'the balls are a third of a period apart');
    const later = ballsAt(el, way, u + T, []);
    assert.deepEqual(later.map((x) => Math.round(x.s * 1e9)), b.map((x) => Math.round(x.s * 1e9)), 'a period later the balls stand where they stood');
  }
  const rings = ringsAt({ type: 'pulse', n: 2, speed: 1, life: 0.75, phase: 0 }, 2.9, T);
  assert.ok(rings.length >= 1 && rings.every((r) => r.rho >= 0 && r.rho <= 0.75 + 1e-9 && r.k < 1), 'a pulse\'s rings grow for their life');
});

test('Solve, on every kind of surface: the ball comes in at a copy of the cannon, along its aim, as that copy fires', () => {
  let solved = 0, tried = 0;
  const byKind = { H: 0, E: 0, S: 0 };
  for (const sig of SURFACES) {
    const { set, locate } = lay(sig), kind = set.kind, r = rnd(sig.length * 977 + 13);
    let here = 0;
    for (let trial = 0; trial < 5; trial++) {
      const P = fixPoint(kind, step(kind, set.p0, turned(kind, set.p0, someDir(kind, set.p0), 6.3 * r()), 0.5 * (set.room || 0.3) * r()));
      const reach = kind === 'E' ? 2.5 * (set.scale || 1) : kind === 'S' ? 2.2 : 2.6;
      const el0 = makeElement(set, locate, 'cannon', P, turned(kind, P, someDir(kind, P), 6.3 * r()), { n: 2, speed: reach * (0.6 + r()), life: 1 });
      const res = solveCannon(set, locate, el0, T);
      tried++;
      assert.ok(res.steps.length >= 1 && Number.isFinite(res.steps[0].gap), `${sig}: where it began is told`);
      if (!res.ok) { assert.equal(res.el, el0, `${sig}: a cannon that was not solved is left as it stood`); continue; }
      solved++; here++; byKind[kind]++;
      const el = res.el, way = cannonWay(set, el, T);
      // each of Newton's steps brought the ball nearer
      for (let i = 1; i < res.steps.length; i++) assert.ok(res.steps[i].gap < res.steps[i - 1].gap, `${sig}: step ${i} is nearer (${res.steps[i].gap} from ${res.steps[i - 1].gap})`);
      assert.ok(res.gap < 1e-6, `${sig}: solved to ${res.gap}`);
      assert.ok(inPiece(set, el.q, 1e-7), `${sig}: the solved cannon stands in the piece`);
      // the end of the way, in the piece, against the cannon there and in the pieces next door
      const end = alongFlight(kind, way.legs, way.len);
      let best = Infinity, turn = 0;
      for (const g of [null, ...set.walls.map((w) => w.g)]) {
        const y = g ? fixPoint(kind, apply3(g, el.q)) : el.q, e = g ? fixDir(kind, y, apply3(g, el.dir)) : el.dir;
        const d = dist(kind, end.x, y);
        if (d < best) { best = d; turn = angleTo(kind, end.x, end.d, e); }
      }
      assert.ok(best < 1e-5, `${sig}: the ball ends on a copy of the cannon (${best} off)`);
      assert.ok(Math.abs(turn) < 1e-5, `${sig}: along that copy's aim (${turn} off)`);
      // the moment: a whole number of the times between two balls (no offset in time is on here)
      close(el.life * el.n, Math.round(el.life * el.n), 1e-9, `${sig}: the ball's life is a whole number of the times between balls`);
      assert.ok(el.life > 0 && el.speed > 0 && Math.abs(el.speed * el.life - el.closed.len) < 1e-9, `${sig}: its speed carries it the closed way in its life`);
      // where it stood is where it stands, as the plane has it: the cannon was moved across its aim only, a little
      const was = fixPoint(kind, apply3(el0.h, el0.q)), now = fixPoint(kind, apply3(el.h, el.q));
      assert.ok(dist(kind, was, now) < (kind === 'E' ? 3 * (set.scale || 1) : 3), `${sig}: the cannon is near where he stood it (${dist(kind, was, now)})`);
      // a ball at the end of its life and the next copy's ball at its beginning are one ball
      const b = ballsAt(el, way, 0.123);
      assert.ok(b.length === Math.round(el.life * el.n), `${sig}: as many balls in the air as its life holds (${b.length})`);
    }
    assert.ok(here >= 1, `${sig}: Solve closes at least one of five cannons (${here})`);
  }
  assert.ok(solved >= 0.6 * tried, `most cannons are solved (${solved} of ${tried})`);
  assert.ok(byKind.H && byKind.E && byKind.S, 'on all three kinds of surface');
});

test('Solve under an offset in time: the ball comes in when the copy it reaches fires, that copy\'s offset counted', () => {
  for (const [sig, text] of [['2222', 't2.1.0.0'], ['*442', 't2.1.0.0'], ['333', 't3.1.2'], ['433', 't3.0.1'], ['332', 't3.1.2'], ['*237', 't2.1.1.1']]) {
    let laid;
    try { laid = lay(sig, text); } catch (e) { assert.fail(`${sig} ${text}: ${e.message}`); }
    const { set, locate, tc } = laid, kind = set.kind, r = rnd(text.length * 31 + sig.length);
    assert.ok(tc && tc.m > 1, `${sig} ${text}: an offset in time is on`);
    const tauOf = (hv) => tc.vals[hv].t / tc.m;
    let shifted = 0, done = 0;
    for (let trial = 0; trial < 8; trial++) {
      const P = fixPoint(kind, step(kind, set.p0, turned(kind, set.p0, someDir(kind, set.p0), 6.3 * r()), 0.4 * (set.room || 0.3) * r()));
      const reach = kind === 'E' ? 2.5 * (set.scale || 1) : kind === 'S' ? 2.2 : 2.6;
      const el0 = makeElement(set, locate, 'cannon', P, turned(kind, P, someDir(kind, P), 6.3 * r()), { n: 2, speed: reach * (0.6 + r()), life: 1 });
      const res = solveCannon(set, locate, el0, T, { tauOf });
      if (!res.ok) continue;
      done++;
      const el = res.el, tau = tauOf(el.closed.hv);
      // its life, less the offset of the copy it reaches, is a whole number of the times between balls
      const whole = (el.life - tau) * el.n;
      close(whole, Math.round(whole), 1e-9, `${sig} ${text}: the life less the offset ${tau} is whole (${whole})`);
      assert.ok(el.life > 0, 'and it has a life');
      if (tau > 0) shifted++;
      // the value Solve named is the value of the copy the way's last leg reaches, or of a piece next door to it
      const way = cannonWay(set, el, T), last = way.legs[way.legs.length - 1];
      const nextDoor = [last.hv, ...set.walls.map((w) => set.mul[last.hv * set.N + w.vi])];
      assert.ok(nextDoor.includes(el.closed.hv), `${sig} ${text}: the copy reached is the last leg's or one next door`);
    }
    assert.ok(done >= 2, `${sig} ${text}: some cannons are solved (${done})`);
    void shifted;
  }
});

test('how far from closing: a solved cannon has no gap, an unsolved one has, and a wheel\'s seam counts in a loop only', () => {
  const { set, locate } = lay('*442'), kind = 'E';
  const P = fixPoint(kind, [set.p0[0] + 0.03, set.p0[1] + 0.02, 1]);
  const c0 = makeElement(set, locate, 'cannon', P, [Math.cos(0.5), Math.sin(0.5), 0], { n: 2, speed: 2.2 * (set.scale || 1), life: 1 });
  const w0 = makeElement(set, locate, 'wheel', P, null, { n: 6, speed: 0.4, r: 0.1 });
  const free = gapsOf([c0, w0], set, locate, false), loop = gapsOf([c0, w0], set, locate, true);
  assert.ok(free.cannons[0].gap > 1e-3 && !free.cannons[0].closed, 'the cannon as he stood it does not close');
  assert.equal(free.wheels[0].seam, 0, 'free, a wheel of any speed has no seam');
  assert.ok(loop.wheels[0].seam > 0.01, 'in a loop it has');
  const res = solveCannon(set, locate, c0, T);
  assert.ok(res.ok, 'the cannon is solved');
  const after = gapsOf([res.el, closeWheel(w0)], set, locate, true);
  assert.ok(after.cannons[0].closed && after.cannons[0].gap < 1e-6 && after.wheels[0].seam < 1e-12 && after.worst < 1e-6, `solved, nothing is left open (${after.worst})`);
  const cl = closing(set, locate, res.el.q, res.el.dir, res.el.speed * res.el.life, 1);
  assert.ok(cl.gap < 1e-6, 'and the way closes when it is flown again');
});

test('the drawing: strokes and things are kept in the piece; undo, redo, the eraser, and the text it is stored as', () => {
  for (const sig of ['*532', '*442', '2222', '*237', '433', 'oo']) {
    const { set, locate } = lay(sig), kind = set.kind, dr = createDrawing();
    const c = fixPoint(kind, set.p0), d = someDir(kind, c), span = kind === 'E' ? 2 * (set.scale || 1) : 2, pts = [];
    for (let i = 0; i <= 40; i++) { const p = step(kind, c, turned(kind, c, d, 0.3), (span * i) / 40); pts.push(p[0], p[1], p[2]); }
    const st = addItem(dr, makeStroke(set, locate, pts, { ink: '#ff0000', w: 0.03, a: 0.8 }));
    assert.ok(st && st.parts.length >= 1 && st.ink === '#ff0000', `${sig}: a stroke is kept`);
    close(strokeLength(kind, st), span, 1e-6 * Math.max(1, span), `${sig}: as long as it was drawn`);
    const wheel = addItem(dr, makeElement(set, locate, 'wheel', step(kind, c, d, 0.9 * span), null, { ink: 'c1', r: 0.1 }));
    assert.ok(inPiece(set, wheel.q, 1e-7), `${sig}: a wheel stood far off stands in the piece`);
    assert.ok(dist(kind, fixPoint(kind, apply3(wheel.h, wheel.q)), step(kind, c, d, 0.9 * span)) < 1e-6, `${sig}: and its symmetry carries it back to where he stood it`);
    const cannon = addItem(dr, makeElement(set, locate, 'cannon', c, d, { ink: 'c0' }));
    assert.equal(dr.items.length, 3);
    assert.ok(reachFrom(dr, kind, set.p0) > 0, 'the drawing reaches somewhere');
    // undo and redo
    assert.ok(canUndo(dr) && !canRedo(dr));
    undo(dr); assert.equal(dr.items.length, 2); assert.ok(canRedo(dr));
    redo(dr); assert.equal(dr.items.length, 3); assert.equal(dr.items[2].id, cannon.id);
    // the eraser: at a point of the stroke, as the plane has it, anywhere along it (and from a copy of it)
    const onStroke = step(kind, c, turned(kind, c, d, 0.3), 0.6 * span);
    // (a small piece has a copy of the cannon near every point: what is asked is that the stroke is among what is found)
    assert.ok(hitItems(dr, set, locate, onStroke, 0.01).includes(st.id), `${sig}: the eraser finds the stroke`);
    if (set.walls.length) assert.ok(hitItems(dr, set, locate, fixPoint(kind, apply3(set.walls[0].g, onStroke)), 0.01).includes(st.id), `${sig}: and from a copy of it`);
    assert.ok(hitItems(dr, set, locate, step(kind, c, d, 0.9 * span), 0.01).includes(wheel.id), `${sig}: and the wheel at its place`);
    assert.equal(removeItems(dr, [st.id]), 1); assert.equal(dr.items.length, 2);
    undo(dr); assert.equal(dr.items.length, 3, 'the eraser is a step of undo');
    // a change of a thing is a step too
    assert.ok(replaceItem(dr, wheel.id, { ...wheel, speed: 3 }));
    assert.equal(dr.items.find((x) => x.id === wheel.id).speed, 3);
    undo(dr); assert.equal(dr.items.find((x) => x.id === wheel.id).speed, 1);
    // stored and read back: the same drawing
    const text = JSON.stringify(packDrawing(dr, kind)), back = unpackDrawing(JSON.parse(text), kind);
    assert.ok(back && back.items.length === 3, `${sig}: read back`);
    revalue(back, set, locate);
    for (let i = 0; i < 3; i++) {
      const a = dr.items[i], b = back.items[i];
      assert.equal(b.type, a.type); assert.equal(b.ink, a.ink);
      if (a.type === 'stroke') { assert.equal(b.parts.length, a.parts.length); close(strokeLength(kind, b), strokeLength(kind, a), 1e-4, 'the stroke'); assert.deepEqual(b.parts.map((p) => p.hv), a.parts.map((p) => p.hv)); }
      else { assert.ok(dist(kind, a.q, b.q) < 1e-5, 'the thing\'s place'); assert.equal(b.hv, a.hv); assert.equal(b.n, a.n); }
    }
    assert.equal(unpackDrawing(JSON.parse(text), kind === 'E' ? 'H' : 'E'), null, 'a drawing is for its own kind of surface');
    assert.ok(clearDrawing(dr) && dr.items.length === 0 && canUndo(dr), 'cleared, and undo brings it back');
    undo(dr); assert.equal(dr.items.length, 3);
  }
});

test('a stroke thinned keeps its ends and stays within the tolerance; a first drawing stands in the piece', () => {
  const pts = [];
  for (let i = 0; i <= 200; i++) pts.push(i / 200, 0.05 * Math.sin(i / 10), 1);
  const thin = thinLine('E', pts, 0.002);
  assert.ok(thin.length < pts.length / 3 && thin.length >= 6, `thinned from ${pts.length / 3} points to ${thin.length / 3}`);
  assert.deepEqual(thin.slice(0, 3), pts.slice(0, 3)); assert.deepEqual(thin.slice(-3), pts.slice(-3));
  for (const sig of SURFACES) {
    const { set, locate } = lay(sig), kind = set.kind;
    const dr = starterDrawing(set, locate, set.room || 0.3);
    assert.ok(dr.items.length === 3 && dr.starter, `${sig}: a wheel, a cannon and a stroke to begin with`);
    for (const it of dr.items) {
      if (it.type === 'stroke') for (const p of it.parts) for (let i = 0; i < p.pts.length; i += 3) assert.ok(inPiece(set, [p.pts[i], p.pts[i + 1], p.pts[i + 2]], 1e-6), `${sig}: the stroke lies in the piece`);
      else assert.ok(inPiece(set, it.q, 1e-6), `${sig}: the ${it.type} stands in the piece`);
    }
    const bead = makeStroke(set, locate, dr.items[0].parts[0].pts, { beads: 3, speed: 1 });
    const way = strokeWay(kind, bead), b = beadsAt(bead, way, 1.3, T);
    assert.equal(b.length, 3);
    for (const x of b) { const at = alongStroke(kind, way, x.s); assert.ok(inPiece(set, fixPoint(kind, at.x), 1e-6), `${sig}: a bead runs on the stroke`); }
  }
});

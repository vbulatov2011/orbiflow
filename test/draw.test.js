// The Draw print's own account of a drawing (src/draw.js), checked without a screen: a stroke keeps the pointer's
// way; its band stands half a width either side of its line in each of the three geometries; a coarser fineness is
// the same stroke with fewer points; chunks leave no gap; what is done can be taken back; and a store gives back the
// drawing it was given.
//
// His words (Sat 12 Dec 2026, 19:51): "I want another layer in the patterns view called Draw … It should be like a
// drawing app. I should be able to select a color and a couple of drawing tools, and just draw on the [Orbiflow]
// directly."
import test from 'node:test';
import assert from 'node:assert/strict';

import {
  DRAW_TOOLS, DRAW_TOOL, DRAW_INKS, DRAW_INK_IDS, DRAW_LODS, CHUNK_PX, inkCss, isDrawTool, isDrawInk,
  fixOn, distOn, homing, makeStroke, chunksOf, limbsOf, chunkLod, lodFor, lodScale, createDrawing, decodeStrokes, paintGroups, nearestImage,
  LIMB_MOST, LIMB_PX,
} from '../src/draw.js';
import { tx, rot, mul } from '../src/hyp.js';

const KINDS = ['H', 'E', 'S'];
/** A point of the model at the flat place (x, y) near the model's middle. */
const at = (kind, x, y) => fixOn(kind, kind === 'S' ? [x, y, Math.sqrt(Math.max(0, 1 - x * x - y * y))] : [x, y, 1]);
/** A wavy way of n places, about `len` long, as a pointer would leave it. */
const wave = (kind, n = 60, len = 0.6, amp = 0.05) => Array.from({ length: n }, (_, i) => { const t = i / (n - 1); return at(kind, -len / 2 + len * t, amp * Math.sin(9 * t)); });
const S0 = 400;                 // the picture's size where the strokes of these tests are drawn: pixels to a unit

test('the tools and the inks are the ones the bar offers', () => {
  assert.deepEqual(DRAW_TOOLS, ['pen', 'marker', 'eraser']);
  for (const t of DRAW_TOOLS) { assert.ok(isDrawTool(t)); assert.ok(DRAW_TOOL[t].px > 0); }
  assert.ok(DRAW_TOOL.pen.px < DRAW_TOOL.marker.px && DRAW_TOOL.marker.px < DRAW_TOOL.eraser.px, 'a pen is thinner than a marker, and an eraser wider than both');
  assert.ok(DRAW_TOOL.marker.alpha < 1, 'a marker shows what is under it');
  assert.equal(DRAW_INK_IDS.length, new Set(DRAW_INK_IDS).size);
  assert.ok(DRAW_INKS.length >= 5);
  for (const k of DRAW_INKS) { assert.ok(isDrawInk(k.id)); assert.match(k.dark, /^#[0-9a-f]{6}$/); assert.match(k.light, /^#[0-9a-f]{6}$/); }
  assert.notEqual(inkCss('ink', true), inkCss('ink', false), 'the page\'s own ink is light on the dark page and dark on the light one');
  assert.equal(inkCss('no such ink', true), inkCss('ink', true));
  assert.ok(!isDrawTool('brush') && !isDrawInk('pink'));
});

test('homing carries a point to the model\'s middle and keeps lengths', () => {
  for (const kind of KINDS) {
    for (const c of [at(kind, 0.3, -0.2), at(kind, -0.6, 0.1), at(kind, 0, 0), kind === 'S' ? [0, 0, -1] : at(kind, 0.01, 0.9)]) {
      const M = homing(kind, c), ap = (p) => [M[0] * p[0] + M[1] * p[1] + M[2] * p[2], M[3] * p[0] + M[4] * p[1] + M[5] * p[2], M[6] * p[0] + M[7] * p[1] + M[8] * p[2]];
      const o = ap(c), mid = kind === 'E' ? [0, 0, 1] : [0, 0, 1];
      for (let i = 0; i < 3; i++) assert.ok(Math.abs(o[i] - mid[i]) < 1e-9, `${kind}: ${o} is not the middle`);
      const a = at(kind, 0.1, 0.2), b = at(kind, -0.2, 0.05);
      assert.ok(Math.abs(distOn(kind, ap(a), ap(b)) - distOn(kind, a, b)) < 1e-9, `${kind}: a length changed`);
    }
  }
});

test('a stroke keeps the pointer\'s ends, and is smooth between them', () => {
  for (const kind of KINDS) {
    const pts = wave(kind), s = makeStroke({ kind, tool: 'pen', ink: 'blue', pts, hw: 1.7 / S0, s0: S0 });
    assert.ok(s && s.n >= pts.length, `${kind}: a smoothed stroke has at least the pointer's places`);
    const first = [s.P[0], s.P[1], s.P[2]], last = [s.P[3 * s.n - 3], s.P[3 * s.n - 2], s.P[3 * s.n - 1]];
    assert.ok(distOn(kind, first, pts[0]) < 1e-9 && distOn(kind, last, pts[pts.length - 1]) < 1e-9, `${kind}: the ends moved`);
    // (every point on the model, and no step longer than three pixels where it was drawn)
    for (let i = 0; i < s.n; i++) {
      const p = [s.P[3 * i], s.P[3 * i + 1], s.P[3 * i + 2]], q = fixOn(kind, p);
      assert.ok(Math.abs(p[2] - q[2]) < 1e-9, `${kind}: point ${i} is off the model`);
      if (i) assert.ok(distOn(kind, p, [s.P[3 * i - 3], s.P[3 * i - 2], s.P[3 * i - 1]]) * S0 < 3.2, `${kind}: a step of more than three pixels at ${i}`);
    }
    // (and near the pointer's way: within a pixel and a half of one of its places' neighbourhood)
    for (let i = 0; i < s.n; i += 7) {
      const p = [s.P[3 * i], s.P[3 * i + 1], s.P[3 * i + 2]];
      const near = Math.min(...pts.map((q) => distOn(kind, p, q)));
      assert.ok(near * S0 < 4.5, `${kind}: the smooth line left the pointer's way by ${(near * S0).toFixed(2)} px`);
    }
  }
  assert.equal(makeStroke({ kind: 'E', pts: [], hw: 1, s0: S0 }), null);
  assert.equal(makeStroke({ kind: 'E', pts: [[0, 0, 1]], hw: 1, s0: 0 }), null);
  assert.equal(makeStroke({ kind: 'E', tool: 'brush', ink: 'pink', pts: [[0, 0, 1]], hw: 0.01, s0: S0 }).tool, 'pen', 'a tool the page does not know is a pen');
});

test('a fast hand\'s corners stay where they were; a tremble between close places is smoothed away', () => {
  for (const kind of KINDS) {
    // (a quick zigzag: every corner is one place of the pointer, 40 px from the next)
    const zig = Array.from({ length: 9 }, (_, i) => at(kind, -0.2 + 0.05 * i, i % 2 ? 0.05 : -0.05));
    const s = makeStroke({ kind, pts: zig, hw: 1.7 / S0, s0: S0 });
    for (const c of zig) {
      let near = Infinity;
      for (let i = 0; i < s.n; i++) near = Math.min(near, distOn(kind, c, [s.P[3 * i], s.P[3 * i + 1], s.P[3 * i + 2]]));
      assert.ok(near * S0 < 0.5, `${kind}: the line misses a corner of the zigzag by ${(near * S0).toFixed(1)} px`);
    }
    // (a slow line whose places are a pixel apart and tremble by a pixel: the line drawn trembles by less than half as much)
    const n = 120, shaky = Array.from({ length: n }, (_, i) => at(kind, -0.15 + (0.3 * i) / n, (i % 2 ? 1 : -1) / S0));
    const t = makeStroke({ kind, pts: shaky, hw: 1.7 / S0, s0: S0 });
    let off = 0;
    for (let i = 8; i < t.n - 8; i++) off = Math.max(off, Math.abs(kind === 'S' ? Math.asin(t.P[3 * i + 1]) : kind === 'H' ? Math.asinh(t.P[3 * i + 1]) : t.P[3 * i + 1]));
    assert.ok(off * S0 < 0.5, `${kind}: a tremble of a pixel is drawn ${(off * S0).toFixed(2)} px wide`);
  }
});

test('a tap is a dot: one place, drawn as a round dot of the stroke\'s width', () => {
  for (const kind of KINDS) {
    const c = at(kind, 0.2, 0.1), hw = 6 / S0, s = makeStroke({ kind, pts: [c], hw, s0: S0 });
    assert.equal(s.n, 1);
    const chunks = chunksOf(s);
    assert.equal(chunks.length, 1);
    const lod = chunkLod(s, chunks[0], lodFor(S0, S0));
    assert.equal(lod.runs.length, 0);
    assert.equal(lod.dots.length, 2);
    assert.ok(lod.dots[1] >= 5);
    for (let i = 0; i < lod.nv; i++) {
      const d = distOn(kind, c, [lod.V[3 * i], lod.V[3 * i + 1], lod.V[3 * i + 2]]);
      assert.ok(Math.abs(d - hw) < 1e-9 * Math.max(1, hw) + 1e-12, `${kind}: a point of the dot is ${d} from its middle, not ${hw}`);
    }
  }
});

test('the band stands half a width either side of the line, in every geometry and at every fineness', () => {
  for (const kind of KINDS) {
    const hw = 5 / S0, s = makeStroke({ kind, tool: 'marker', pts: wave(kind, 80, 0.5, 0.03), hw, s0: S0 });
    const line = Array.from({ length: s.n }, (_, i) => [s.P[3 * i], s.P[3 * i + 1], s.P[3 * i + 2]]);
    for (const ch of chunksOf(s)) {
      for (let k = 0; k < DRAW_LODS; k++) {
        const lod = chunkLod(s, ch, k);
        assert.ok(lod.nv > 0);
        // (a place of the band: its left and its right point, each half a width from the line, give or take what the
        // fineness lets a point be off the line and a gentle corner's mitre)
        const slack = 0.31 / lodScale(S0, k) + 0.06 * hw;
        for (let r = 0; r < lod.runs.length; r += 2) {
          for (let i = 0; i < 2 * lod.runs[r + 1]; i++) {
            const j = 3 * (lod.runs[r] + i), p = [lod.V[j], lod.V[j + 1], lod.V[j + 2]];
            const d = Math.min(...line.map((q) => distOn(kind, p, q)));
            assert.ok(d <= hw * 1.06 + 1e-9 && d >= hw - slack - 2.6 / S0, `${kind}, fineness ${k}: a point of the band is ${(d * S0).toFixed(3)} px from the line (half a width is ${(hw * S0).toFixed(1)})`);
          }
        }
      }
    }
  }
});

test('a coarser fineness is the same stroke with no more points, and the coarsest has few', () => {
  for (const kind of KINDS) {
    const s = makeStroke({ kind, pts: wave(kind, 120, 0.8, 0.08), hw: 1.7 / S0, s0: S0 });
    let total0 = 0, totalLast = 0;
    for (const ch of chunksOf(s)) {
      let was = Infinity;
      for (let k = 0; k < DRAW_LODS; k++) {
        const lod = chunkLod(s, ch, k);
        assert.ok(lod.n <= was, `${kind}: fineness ${k} has more points (${lod.n}) than the finer one (${was})`);
        was = lod.n;
        if (k === 0) total0 += lod.n;
        if (k === DRAW_LODS - 1) totalLast += lod.n;
      }
      assert.equal(chunkLod(s, ch, 3), chunkLod(s, ch, 3), 'a fineness is made once');
    }
    assert.ok(totalLast * 3 <= total0, `${kind}: the coarsest (${totalLast} points) is not much less than the finest (${total0})`);
  }
  assert.equal(lodFor(S0, S0 * 100), 0, 'a stroke drawn larger than its finest is drawn with its finest');
  assert.equal(lodFor(S0, S0 / 1e9), DRAW_LODS - 1);
  assert.ok(lodFor(S0, S0) > 0 && lodScale(S0, lodFor(S0, S0)) >= S0, 'the fineness chosen for a size is good at that size');
  for (const s of [3, 17, 140, 399, 400, 401, 3000]) assert.ok(lodScale(S0, lodFor(S0, s)) >= Math.min(s, lodScale(S0, 0)) - 1e-9);
});

test('a long stroke is cut into chunks that share their ends, each no longer than a hand\'s stroke', () => {
  for (const kind of KINDS) {
    const n = 400, len = kind === 'S' ? 1.6 : 2.4;
    const pts = Array.from({ length: n }, (_, i) => at(kind, kind === 'S' ? 0.8 * Math.sin((len * i) / n - len / 2) : -len / 2 + (len * i) / n, 0.02 * Math.sin(i / 5)));
    const s = makeStroke({ kind, pts, hw: 1.7 / S0, s0: S0 }), chunks = chunksOf(s);
    assert.ok(chunks.length >= 3, `${kind}: ${chunks.length} chunks of a stroke ${len} long`);
    assert.equal(chunks[0].a, 0);
    assert.equal(chunks[chunks.length - 1].b, s.n - 1);
    for (let i = 1; i < chunks.length; i++) assert.equal(chunks[i].a, chunks[i - 1].b, `${kind}: a gap between chunks`);
    for (const ch of chunks) {
      assert.ok(ch.r * S0 <= CHUNK_PX * 0.75 + 12, `${kind}: a chunk reaches ${(ch.r * S0).toFixed(0)} px from its middle`);
      for (let i = ch.a; i <= ch.b; i++) assert.ok(distOn(kind, ch.c, [s.P[3 * i], s.P[3 * i + 1], s.P[3 * i + 2]]) <= ch.r + 1e-12);
      assert.ok(ch.hw > 0);
    }
    assert.equal(chunksOf(s), chunks, 'the chunks are made once');
  }
});

test('a sharp corner gets a dot and a cut in the band; a gentle bend gets neither', () => {
  const corner = [at('E', -0.2, 0), at('E', 0, 0), at('E', 0, 0.2)];
  const s = makeStroke({ kind: 'E', pts: corner, hw: 4 / S0, s0: S0, raw: true }), lod = chunkLod(s, chunksOf(s)[0], 0);
  assert.equal(lod.runs.length / 2, 2, 'two stretches of band');
  assert.equal(lod.dots.length / 2, 3, 'a dot at each end and one on the corner');
  const bend = [at('E', -0.2, 0), at('E', 0, 0.01), at('E', 0.2, 0)];
  const g = makeStroke({ kind: 'E', pts: bend, hw: 4 / S0, s0: S0, raw: true }), gl = chunkLod(g, chunksOf(g)[0], 0);
  assert.equal(gl.runs.length / 2, 1);
  assert.equal(gl.dots.length / 2, 2);
});

test('every point of a band belongs to one stretch or one dot, and to no other (a zigzag, at every fineness)', () => {
  // (until Sun 13 Dec 2026 a stretch after a corner began on the corner's dot: its band was drawn from the dot's points)
  for (const kind of KINDS) {
    const zig = Array.from({ length: 41 }, (_, i) => at(kind, -0.3 + 0.015 * i, (i % 20 < 10 ? i % 20 : 20 - (i % 20)) * 0.02));
    for (const hw of [8 / S0, 1.7 / S0]) {
      const s = makeStroke({ kind, tool: 'marker', pts: zig, hw, s0: S0, raw: true });
      for (const node of [...chunksOf(s), ...limbsOf(s)]) {
        for (let k = 0; k < DRAW_LODS; k++) {
          const lod = chunkLod(s, node, k), owner = new Uint8Array(lod.nv);
          for (let d = 0; d < lod.dots.length; d += 2) for (let i = 0; i < lod.dots[d + 1]; i++) owner[lod.dots[d] + i]++;
          for (let r = 0; r < lod.runs.length; r += 2) for (let i = 0; i < 2 * lod.runs[r + 1]; i++) owner[lod.runs[r] + i]++;
          assert.ok(owner.every((x) => x === 1), `${kind}, fineness ${k}: ${owner.filter((x) => x !== 1).length} of ${lod.nv} points belong to none or to two`);
          // (and the two points of every place of a stretch stand a width apart, as a band's do: a dot's would not)
          for (let r = 0; r < lod.runs.length; r += 2) {
            for (let i = 0; i < lod.runs[r + 1]; i++) {
              const l = 3 * (lod.runs[r] + 2 * i), a = [lod.V[l], lod.V[l + 1], lod.V[l + 2]], b = [lod.V[l + 3], lod.V[l + 4], lod.V[l + 5]];
              const w = distOn(kind, a, b);
              assert.ok(w > 1.98 * hw && w < 2 * hw / Math.cos(0.32) + 1e-9, `${kind}, fineness ${k}: a place of the band is ${(w / hw).toFixed(2)} half widths across`);
            }
          }
        }
      }
    }
  }
});

test('a stroke\'s limbs are its chunks in order, each reaching no farther than a copy of the piece can stand from it', () => {
  for (const kind of KINDS) {
    const n = 900, len = kind === 'S' ? 2.6 : 4.2;
    const pts = Array.from({ length: n }, (_, i) => at(kind, kind === 'S' ? 0.9 * Math.sin((len * i) / n - len / 2) : -len / 2 + (len * i) / n, 0.03 * Math.sin(i / 7)));
    const s = makeStroke({ kind, pts, hw: 1.7 / S0, s0: S0 }), chunks = chunksOf(s), limbs = limbsOf(s);
    assert.ok(limbs.length >= 2 && limbs.length < chunks.length, `${kind}: ${limbs.length} limbs of ${chunks.length} chunks`);
    assert.deepEqual(limbs.flatMap((lb) => lb.chunks), chunks, `${kind}: the limbs' chunks are the stroke's, in order`);
    const most = kind === 'E' ? LIMB_PX / S0 : Math.min(LIMB_PX / S0, LIMB_MOST);
    for (const lb of limbs) {
      assert.equal(lb.a, lb.chunks[0].a); assert.equal(lb.b, lb.chunks[lb.chunks.length - 1].b);
      if (lb.chunks.length > 1) assert.ok(lb.r <= most + 1e-9, `${kind}: a limb reaches ${(lb.r * S0).toFixed(0)} px from its middle`);
      for (let i = lb.a; i <= lb.b; i++) assert.ok(distOn(kind, lb.c, [s.P[3 * i], s.P[3 * i + 1], s.P[3 * i + 2]]) <= lb.r + 1e-12);
      // (a limb is drawn as a chunk is: the same band at a fineness, from its first place to its last)
      const lod = chunkLod(s, lb, 4);
      assert.ok(lod.nv >= 4 && lod.runs.length >= 2);
    }
    assert.equal(limbsOf(s), limbs, 'the limbs are made once');
  }
});

test('what is done can be taken back, and a cleared drawing too', () => {
  const D = createDrawing('E'), mk = (ink, tool = 'pen') => makeStroke({ kind: 'E', tool, ink, pts: wave('E', 12), hw: 0.004, s0: S0 });
  assert.ok(D.isEmpty() && !D.canUndo() && !D.canRedo());
  assert.equal(D.undo(), false);
  assert.equal(D.clear(), false, 'an empty drawing has nothing to clear');
  const a = mk('red'), b = mk('blue'), c = mk('green');
  D.add(a); D.add(b);
  assert.deepEqual(D.strokes, [a, b]);
  assert.ok(D.undo()); assert.deepEqual(D.strokes, [a]); assert.ok(D.canRedo());
  assert.ok(D.redo()); assert.deepEqual(D.strokes, [a, b]);
  D.undo(); D.add(c);
  assert.ok(!D.canRedo(), 'a new stroke leaves nothing to do again');
  assert.deepEqual(D.strokes, [a, c]);
  const stamp = D.stamp;
  assert.ok(D.clear()); assert.ok(D.isEmpty()); assert.ok(D.stamp > stamp);
  assert.ok(D.undo(), 'Clear is taken back like a stroke'); assert.deepEqual(D.strokes, [a, c]);
  assert.ok(D.redo()); assert.ok(D.isEmpty());
  D.undo(); D.undo(); D.undo();
  assert.ok(D.isEmpty() && !D.canUndo());
  assert.equal(D.add(makeStroke({ kind: 'S', pts: [[0, 0, 1]], hw: 0.01, s0: S0 })), false, 'a stroke of another geometry is not this drawing\'s');
  assert.equal(D.add(null), false);
});

test('a store gives back the drawing it was given', () => {
  for (const kind of KINDS) {
    const D = createDrawing(kind);
    D.add(makeStroke({ kind, tool: 'pen', ink: 'red', pts: wave(kind, 40, 0.5), hw: 1.7 / S0, s0: S0 }));
    D.add(makeStroke({ kind, tool: 'marker', ink: 'green', pts: wave(kind, 30, 0.3, 0.1), hw: wave(kind, 30).map((_, i) => (5 + (i % 4)) / S0), s0: S0 }));
    D.add(makeStroke({ kind, tool: 'eraser', pts: [at(kind, 0.1, 0.1)], hw: 13 / S0, s0: S0 }));
    const text = JSON.stringify(D.encode()), E = createDrawing(kind);
    assert.equal(E.load(JSON.parse(text)), 3);
    assert.ok(!E.canUndo(), 'what a store gave is not a stroke to take back');
    for (let i = 0; i < 3; i++) {
      const a = D.strokes[i], b = E.strokes[i];
      assert.equal(b.tool, a.tool); assert.equal(b.ink, a.ink); assert.equal(b.n, a.n);
      assert.ok(Math.abs(b.s0 - a.s0) < 1e-3);
      for (let j = 0; j < a.n; j++) {
        assert.ok(distOn(kind, [a.P[3 * j], a.P[3 * j + 1], a.P[3 * j + 2]], [b.P[3 * j], b.P[3 * j + 1], b.P[3 * j + 2]]) * S0 < 1e-3, `${kind}: a point moved in the store`);
        assert.ok(Math.abs(a.W[j] - b.W[j]) * S0 < 1e-2);
      }
    }
    assert.ok(text.length < 40 * (D.strokes[0].n + D.strokes[1].n) + 600, `${kind}: ${text.length} characters for two strokes and a dot`);
    assert.deepEqual(decodeStrokes(kind === 'H' ? 'E' : 'H', JSON.parse(text)), [], 'another geometry\'s drawing is not read');
    assert.deepEqual(decodeStrokes(kind, { v: 99, kind, strokes: [] }), []);
    assert.deepEqual(decodeStrokes(kind, null), []);
    assert.deepEqual(decodeStrokes(kind, { v: 1, kind, strokes: [{ t: 'pen', i: 'red', s: 100, w: 0.01, p: ['x'] }, null, { p: [] }] }), []);
  }
});

test('strokes of one pen and ink are one fill; a marker\'s stroke is its own; erasers that follow one another are one', () => {
  const mk = (tool, ink) => makeStroke({ kind: 'E', tool, ink, pts: [[0, 0, 1], [0.1, 0, 1]], hw: 0.01, s0: S0 });
  const list = [mk('pen', 'red'), mk('pen', 'red'), mk('pen', 'blue'), mk('marker', 'blue'), mk('marker', 'blue'), mk('eraser', 'ink'), mk('eraser', 'red'), mk('pen', 'red')];
  const groups = paintGroups(list);
  assert.deepEqual(groups.map((g) => [g.tool, g.strokes.length]), [['pen', 2], ['pen', 1], ['marker', 1], ['marker', 1], ['eraser', 2], ['pen', 1]]);
  assert.deepEqual(groups.flatMap((g) => g.strokes), list, 'in the order they were drawn');
  assert.deepEqual(paintGroups([]), []);
});

test('the nearest image of a point is found across the walls of a piece', () => {
  // (the plane's lattice of unit steps: a point three and a half cells away comes back next to the other)
  const T = (x, y) => ({ g: [1, 0, x, 0, 1, y, 0, 0, 1] }), walls = [T(1, 0), T(-1, 0), T(0, 1), T(0, -1)];
  const got = nearestImage('E', walls, [3.4, -2.2, 1], [0.1, 0.1, 1]);
  assert.ok(Math.abs(got[0] - 0.4) < 1e-9 && Math.abs(got[1] + 0.2) < 1e-9, String(got));
  assert.deepEqual(nearestImage('E', walls, [0.2, 0.2, 1], [0.1, 0.1, 1]), [0.2, 0.2, 1], 'a point already nearest stays');
  assert.deepEqual(nearestImage('E', [], [5, 5, 1], [0, 0, 1]), [5, 5, 1], 'no wall, no other image');
  // (the hyperbolic plane: a translation along x and its inverse, and the same after a quarter turn)
  const a = 1.2, Q = rot(Math.PI / 2), Qi = rot(-Math.PI / 2);
  const wh = [tx(a), tx(-a), mul(mul(Q, tx(a)), Qi), mul(mul(Q, tx(-a)), Qi)].map((g) => ({ g }));
  const near = fixOn('H', [0.05, 0.02, 0]), x = fixOn('H', [0.07, 0.01, 0]);
  const far = [tx(a), tx(a), mul(mul(Q, tx(a)), Qi)].reduce((p, g) => fixOn('H', [g[0] * p[0] + g[1] * p[1] + g[2] * p[2], g[3] * p[0] + g[4] * p[1] + g[5] * p[2], g[6] * p[0] + g[7] * p[1] + g[8] * p[2]]), x);
  assert.ok(distOn('H', far, near) > 2);
  const back = nearestImage('H', wh, far, near);
  assert.ok(distOn('H', back, near) <= distOn('H', x, near) + 1e-9, `came back to ${distOn('H', back, near)} from the point it began beside`);
});

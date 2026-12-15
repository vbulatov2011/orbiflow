// A line of ink that lets the ground through, laid as its outline (draw-outline.js).
//
// His ask of Sat 12 Dec 2026, 21:20: "I want to add a new draw layer and draw on the Orbiflow directly". What the
// outline is for was seen on ∗237 in the half-plane, one line half as strong (Sun 13 Dec): beads, a line that got
// brighter as it got thinner, and a row of ticks at the bends. The rule is checked over lines of every shape that
// a hand or a chart makes: straight, bent a little, bent sharply, turned back on themselves, of a width that
// changes along them, and thinner than a pixel.
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { createOutline, SOLID_PX, SHEER_GAP_PX, SHEER_ROUND_PX } from '../src/draw-outline.js';

/** A path that keeps what it is given: each figure as its corners, a round as its centre and radius. */
function recorder() {
  const figs = [];
  let cur = null;
  return {
    figs,
    moveTo(x, y) { cur = { pts: [[x, y]] }; figs.push(cur); },
    lineTo(x, y) { cur.pts.push([x, y]); },
    arc(x, y, r, a0, a1) {
      // (a whole round, the way the canvas goes: by angles that grow)
      assert.ok(Math.abs(a1 - a0 - 2 * Math.PI) < 1e-12, 'a round is a whole one');
      cur.round = { x, y, r };
      cur.pts = [];
      for (let i = 0; i < 48; i++) { const a = a0 + ((a1 - a0) * i) / 48; cur.pts.push([x + r * Math.cos(a), y + r * Math.sin(a)]); }
    },
  };
}
const area2 = (pts) => { let s = 0; for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; s += a[0] * b[1] - b[0] * a[1]; } return s; };
/** How many times the figure goes round the point (its corners in order). */
function winding(f, x, y) {
  if (f.round) return Math.hypot(x - f.round.x, y - f.round.y) < f.round.r ? 1 : 0;
  let w = 0;
  const p = f.pts;
  for (let i = 0; i < p.length; i++) {
    const a = p[i], b = p[(i + 1) % p.length];
    if (a[1] <= y) { if (b[1] > y && (b[0] - a[0]) * (y - a[1]) - (x - a[0]) * (b[1] - a[1]) > 0) w++; }
    else if (b[1] <= y && (b[0] - a[0]) * (y - a[1]) - (x - a[0]) * (b[1] - a[1]) < 0) w--;
  }
  return w;
}
const covered = (figs, x, y) => { let w = 0; for (const f of figs) w += winding(f, x, y); return w; };
/**
 * The line through the points (x, y, w) is every round of the line's width there, along it. How deep the point is
 * inside the nearest of them (below 0) or how far outside them all (above 0), how wide the line is there, and
 * whether that round is one of the line's two ends, the point lying beyond it.
 */
function nearest(line, x, y) {
  let best = Infinity, wide = 0, end = false;
  for (let i = 0; i + 1 < line.length; i++) {
    const a = line[i], b = line[i + 1], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy), K = Math.max(1, Math.ceil(L / 0.15));
    for (let k = 0; k <= K; k++) {
      const t = k / K, w = a[2] + t * (b[2] - a[2]), d = Math.hypot(x - a[0] - t * dx, y - a[1] - t * dy) - 0.5 * w;
      if (d < best) {
        best = d; wide = w;
        const u = L > 0 ? ((x - a[0]) * dx + (y - a[1]) * dy) / (L * L) : 0;
        end = (i === 0 && k === 0 && u < 0) || (i === line.length - 2 && k === K && u > 1);
      }
    }
  }
  return { d: best, w: wide, end };
}
function laid(line) {
  const P = recorder(), o = createOutline();
  o.begin(P);
  for (const p of line) o.to(p[0], p[1], p[2]);
  o.end();
  return P.figs;
}
/** Lines of the kinds a hand and a chart make. `r`: a number in 0..1 for each call. */
function lines(r) {
  const out = [];
  // an arc of a circle, as a chart's stretches are: a slight bend at every point, to the left and to the right
  for (const turn of [1, -1]) for (const w of [0.4, 2, 9, 30]) for (const R of [12, 60, 400]) {
    const pts = [];
    for (let i = 0; i <= 24; i++) { const a = turn * (i * 9) / R; pts.push([200 + R * Math.sin(a), 200 + turn * R * (1 - Math.cos(a)), w]); }
    out.push({ name: `an arc of radius ${R} to the ${turn > 0 ? 'left' : 'right'}, ${w} px wide`, pts });
  }
  // a hand's line: steps of every length and turn, the width as the chart changes it
  for (let k = 0; k < 40; k++) {
    const pts = [];
    let x = 100 + 200 * r(), y = 100 + 200 * r(), dir = 2 * Math.PI * r(), w = 0.3 + 14 * r() * r();
    const wild = k % 4 === 0;
    for (let i = 0; i < 30; i++) {
      pts.push([x, y, w]);
      dir += (wild ? 3 : 0.5) * (r() - 0.5);
      const st = 0.5 + 14 * r();
      x += st * Math.cos(dir); y += st * Math.sin(dir); w = Math.max(0.05, w * (0.9 + 0.2 * r()));
    }
    out.push({ name: `a hand's line ${k}${wild ? ', turning sharply' : ''}`, pts });
  }
  // a line that turns straight back, and one with a point given twice
  out.push({ name: 'a line turned back on itself', pts: [[50, 50, 6], [120, 50, 6], [60, 50.5, 6]] });
  out.push({ name: 'a point given twice', pts: [[50, 50, 6], [90, 70, 6], [90, 70, 6], [130, 60, 6]] });
  return out;
}
function seeded(seed) { let s = seed >>> 0; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; }

test('every piece of an outline goes round the same way, so that none cuts a hole in the pieces under it', () => {
  let pieces = 0, rounds = 0, gaps = 0;
  for (const L of lines(seeded(7))) {
    for (const f of laid(L.pts)) {
      const a = area2(f.pts);
      assert.ok(a > -1e-9, `${L.name}: a piece goes round the other way (twice its area ${a})`);
      pieces++; if (f.round) rounds++; else if (f.pts.length === 3) gaps++;
    }
  }
  assert.ok(pieces > 2000 && rounds > 100 && gaps > 300, `${pieces} pieces, ${rounds} rounds, ${gaps} three-sided ones were looked at`);
});

test('the outline is the line: what lies within the line\'s width of it is covered, and what lies outside is not', () => {
  // (places taken at random round each line. Within a twentieth of a pixel of the line's edge, and a sixteenth of
  // its width, a place may be either: a piece's sides are straight where the true edge bends, and its corners
  // stand square to the stretch where the width changes along it. Beyond the end of a line too thin for a round
  // end, too.)
  const r = seeded(11);
  let inside = 0, outside = 0;
  for (const L of lines(seeded(7))) {
    const figs = laid(L.pts);
    for (let k = 0; k < 400; k++) {
      const p = L.pts[Math.floor(r() * L.pts.length)], x = p[0] + 2.2 * p[2] * (r() - 0.5) + 6 * (r() - 0.5), y = p[1] + 2.2 * p[2] * (r() - 0.5) + 6 * (r() - 0.5);
      const n = nearest(L.pts, x, y), slack = 0.05 + 0.06 * n.w;
      const w = covered(figs, x, y);
      assert.ok(w >= 0, `${L.name}: a place is gone round the wrong way (${w})`);
      if (n.end && n.w < SOLID_PX) continue;
      if (n.d < -slack) { assert.ok(w > 0, `${L.name}: ${(-n.d).toFixed(3)} px inside the line, which is ${n.w.toFixed(2)} px wide there, and not covered (at ${x.toFixed(2)}, ${y.toFixed(2)})`); inside++; }
      else if (n.d > slack) { assert.equal(w, 0, `${L.name}: ${n.d.toFixed(3)} px outside the line, which is ${n.w.toFixed(2)} px wide there, and covered (at ${x.toFixed(2)}, ${y.toFixed(2)})`); outside++; }
    }
  }
  assert.ok(inside > 3000 && outside > 3000, `${inside} places inside and ${outside} outside were looked at`);
});

test('on the outside of a bend the gap between two pieces is filled: by a three-sided piece where it is slight, by a round where it is not, and left where nobody could see it', () => {
  // (a line 10 px wide that turns by the angle `th` once: the gap at its edge is 5 px times what the turn moves
  // the unit normal, |Δn| along x plus along y)
  for (const turn of [1, -1]) for (const th of [0.002, 0.004, 0.01, 0.03, 0.05, 0.1, 0.5, 1.2, 2.5]) {
    const a = turn * th, pts = [[100, 100, 10], [130, 100, 10], [130 + 30 * Math.cos(a), 100 + 30 * Math.sin(a), 10]];
    const figs = laid(pts), gap = 5 * (Math.abs(Math.sin(a)) + Math.abs(1 - Math.cos(a)));
    const tri = figs.filter((f) => !f.round && f.pts.length === 3), rounds = figs.filter((f) => f.round);
    const name = `a turn of ${th} to the ${turn > 0 ? 'left' : 'right'} (a gap of ${gap.toFixed(3)} px)`;
    // (two rounds are the line's ends)
    if (gap > SHEER_ROUND_PX) { assert.equal(rounds.length, 3, `${name}: a round at the bend`); assert.equal(tri.length, 0, name); }
    else if (gap > SHEER_GAP_PX) { assert.equal(tri.length, 1, `${name}: a three-sided piece`); assert.equal(rounds.length, 2, name); }
    else { assert.equal(tri.length, 0, `${name}: nothing`); assert.equal(rounds.length, 2, name); }
    // the middle of the gap, just inside the line's edge on the outside of the bend, is covered
    if (gap > SHEER_GAP_PX) {
      const half = a / 2, side = turn > 0 ? -1 : 1, depth = 5 * Math.cos(half) - 0.02;
      const gx = 130 + side * depth * -Math.sin(half), gy = 100 + side * depth * Math.cos(half);
      assert.ok(covered(figs, gx, gy) > 0, `${name}: the gap's middle, at the line's edge, is covered`);
    }
  }
});

test('a line under three quarters of a pixel has no rounds, a point that stands alone is a round, and a line that ends begins another', () => {
  const thin = laid([[10, 10, 0.5], [30, 14, 0.5], [50, 12, 0.5]]);
  assert.equal(thin.filter((f) => f.round).length, 0, 'a thin line has no round ends');
  assert.ok(thin.filter((f) => f.pts.length === 4).length === 2, 'and a four-sided piece for each stretch');
  const wide = laid([[10, 10, SOLID_PX], [30, 14, SOLID_PX]]);
  assert.equal(wide.filter((f) => f.round).length, 2, 'from three quarters of a pixel on: a round at each end');
  for (const w of [0.2, 4]) {
    const dot = laid([[10, 10, w]]);
    assert.equal(dot.length, 1); assert.ok(dot[0].round && Math.abs(dot[0].round.r - w / 2) < 1e-12, `a point alone, ${w} px wide: a round of that width`);
  }
  // two lines through one maker: nothing joins the end of the first to the start of the second
  const P = recorder(), o = createOutline();
  o.begin(P);
  o.to(0, 0, 4); o.to(20, 0, 4); o.end();
  o.to(200, 200, 4); o.to(220, 200, 4); o.end();
  assert.equal(P.figs.filter((f) => !f.round).length, 2, 'two stretches');
  assert.equal(covered(P.figs, 100, 100), 0, 'and nothing between the two lines');
  assert.equal(P.figs.filter((f) => f.round).length, 4, 'each with its two round ends');
  // a width that changes along a stretch: the piece is as wide at each end as the line is there
  const taper = laid([[0, 0, 2], [40, 0, 12]]).find((f) => f.pts.length === 4);
  const ys = taper.pts.map((p) => Math.abs(p[1])).sort((a, b) => a - b);
  assert.deepEqual(ys.map((v) => +v.toFixed(9)), [1, 1, 6, 6]);
});

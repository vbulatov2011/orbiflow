#!/usr/bin/env node
// clocks-room.mjs — every pre-coded surface, in the Clocks print: does a scroll stand where its piece has room, and
// is it as large as the piece lets it be?
//
//   node tools/clocks-room.mjs [--only 4*2,3*4] [--least 0.8]
//
// No browser: the scroll is placed by src/clocks.js as the page places it. Exits 1 if, on a surface whose piece is
// closed in, the scroll's place has less than --least (0.8) of the most room any place of the piece has; or if, on
// a surface whose piece goes on for ever (a rosette's wedge, a funnel), the scroll has left the piece's own point,
// where it stands by rule (such a piece has no middle).
//
// Made for his note of Fri 11 Dec 2026, 18:30 ("in the four star two, the clocks animation, there's a lot of empty
// space, too much"). A scroll stood on its piece's own point, however near a wall that was: on 4∗2 it had 0.40 of
// the room its piece has, on 3∗4 0.15. The case he named is one of a list, and this is the list: the famous
// orbifolds and the chips (tools/jets-list.mjs).
//
// For each surface: the share of the most room (the piece's largest inner circle, found uphill from a grid of
// starts) that the scroll's place has; the scroll's reach; and how much of the piece a round of that reach covers
// (on the plane, where a piece has an area that is simple to say).
import { makeModel } from '../src/model.js';
import { baseFluidDomain } from '../src/fluid-domain.js';
import { tcGroup } from '../src/tc-kernel.js';
import { buildClocks, clockDist, frameAt, outFrom, roomAt, pieceRays, openAngle, ROOM_OPEN } from '../src/clocks.js';
import { precoded } from './jets-list.mjs';

if (process.env.NODE_TEST_CONTEXT) process.exit(0);
const args = process.argv.slice(2), opt = {};
for (let i = 0; i < args.length; i++) if (args[i].startsWith('--')) opt[args[i].slice(2)] = args[++i];
const list = opt.only ? opt.only.split(',') : precoded(), LEAST = Number(opt.least) || 0.8;
const fixOf = (kind) => (kind === 'H' ? (v) => [v[0], v[1], Math.hypot(1, v[0], v[1])] : kind === 'S' ? (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; } : (v) => [v[0], v[1], 1]);

/** The most room any place of the piece has, within `far` of p0: uphill from a grid of starts, by steps all round. */
function mostRoom(set, far, edge = null) {
  const { kind, p0, walls } = set, fix = fixOf(kind), fr0 = frameAt(kind, p0);
  let best = roomAt(kind, p0, walls, p0, edge);
  for (let i = -5; i <= 5; i++) for (let j = -5; j <= 5; j++) {
    let q = fix(outFrom(kind, p0, fr0, (i / 5) * far, (j / 5) * far)), r = roomAt(kind, p0, walls, q, edge), step = 0.08 * far;
    if (!(r > 0)) continue;
    for (let it = 0; it < 70 && step > 1e-5 * far; it++) {
      const fr = frameAt(kind, q);
      let moved = false;
      for (let d = 0; d < 12; d++) { const th = (Math.PI * d) / 6, y = fix(outFrom(kind, q, fr, step * Math.cos(th), step * Math.sin(th))), rr = roomAt(kind, p0, walls, y, edge); if (rr > r + 1e-12) { r = rr; q = y; moved = true; } }
      if (!moved) step *= 0.5;
    }
    if (r > best) best = r;
  }
  return best;
}

let bad = 0, judged = 0, open = 0, none = 0, least = { share: Infinity, sig: '' };
const t0 = Date.now(), shares = [], owns = [];
for (const sig of list) {
  let set = null;
  let edge = null, isOpen = false;
  try {
    const m = makeModel(sig), base = m && m.kind !== 'B' ? baseFluidDomain(m) : null;
    // (as the page gives it: a flat piece's sides, and a frieze's strip, whose edges close the piece in)
    const flat = base && base.kind === 'E' && !base.rosette ? { e1: base.e1, e2: base.e2, inv: base.inv, frieze: !!base.frieze, stripHalf: base.stripHalf || 0 } : null;
    isOpen = !!(base && (base.rosette || base.hasFunnel));
    set = base ? buildClocks(tcGroup(base), null, flat, isOpen) : null;
    if (flat && flat.frieze && flat.stripHalf > 0) edge = (x) => flat.stripHalf - Math.abs(x[1]);
  } catch (e) { set = null; }
  if (!set || !set.walls.length) { none++; console.log(`--   ${sig.padEnd(10)} no piece with walls (a bad orbifold, or a surface with no symmetry)`); continue; }
  const rays = pieceRays(set.kind, set.p0, set.walls, edge), endless = rays.filter((x) => !Number.isFinite(x)).length;
  const openTo = edge ? 0 : openAngle(set.kind, set.p0, set.walls), moved = clockDist(set.kind, set.q, set.p0);
  const finite = rays.filter(Number.isFinite), far = Math.min(set.kind === 'S' ? 0.9 * Math.PI : 3.5, Math.max(...finite, 0) || 1);
  const top = Math.min(mostRoom(set, far, edge), set.kind === 'H' ? 1 / 0.84 : set.kind === 'S' ? 1.05 / 0.84 : Infinity);
  const share = Math.min(set.room, top) / top, own = Math.min(roomAt(set.kind, set.p0, set.walls, set.p0, edge), top) / top;
  // (how much of a flat piece a round of the scroll's reach covers: the piece is the part of the plane nearer p0 than any copy of it, and its area is read off a grid)
  let cover = null;
  if (set.kind === 'E' && !endless) {
    const fr = frameAt('E', set.p0), R = Math.max(...finite), G = 60;
    let inside = 0;
    for (let i = -G; i <= G; i++) for (let j = -G; j <= G; j++) if (roomAt('E', set.p0, set.walls, [set.p0[0] + (i / G) * R, set.p0[1] + (j / G) * R, 1], edge) > 0) inside++;
    cover = (Math.PI * set.r * set.r) / (inside * (R / G) * (R / G));
  }
  // (open: the surface says so, a rosette or one with a funnel; a flat wedge open by its walls counts too)
  const closed = !(isOpen || (set.kind === 'E' && !edge && openTo > ROOM_OPEN));
  if (closed) { judged++; shares.push(share); owns.push(own); if (share < least.share) least = { share, sig }; } else open++;
  const fail = closed ? share < LEAST : moved > 1e-9;
  if (fail) bad++;
  console.log(`${fail ? 'FAIL' : closed ? 'ok  ' : 'open'} ${sig.padEnd(10)} ${set.kind}  the scroll's place has ${share.toFixed(2)} of the most room (the piece's own point ${own.toFixed(2)}); reach ${set.r.toFixed(3)}${cover !== null ? `; a round of it covers ${cover.toFixed(2)} of the piece` : ''}${closed ? '' : `; the piece is open to ${((180 * openTo) / Math.PI).toFixed(0)} degrees of the ways out, and its scroll ${moved > 1e-9 ? `has LEFT its own point by ${moved.toFixed(3)}` : 'stands on its own point'}`}`);
}
shares.sort((a, b) => a - b); owns.sort((a, b) => a - b);
console.log(`${list.length} surfaces: ${judged} with a closed piece, the least share ${Number.isFinite(least.share) ? least.share.toFixed(2) : '-'} (${least.sig}), the middle one ${shares.length ? shares[Math.floor(shares.length / 2)].toFixed(2) : '-'} (the pieces' own points: ${owns.length ? owns[0].toFixed(2) : '-'} and ${owns.length ? owns[Math.floor(owns.length / 2)].toFixed(2) : '-'}, ${owns.filter((x) => x < 0.8).length} of them under 0.8); ${open} whose piece goes on for ever (their scrolls on their own points); ${none} with no piece; ${bad} wrong (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
process.exit(bad ? 1 : 0);

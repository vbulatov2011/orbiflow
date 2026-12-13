// unfold-copies.js — the copies of a tile grown into the pattern: what the sphere's Unfold (unfold-sph.js) and the open
// surfaces' (unfold-open.js) write alike. Each keeps its own: how a copy is found and where it stands (a turn of the
// globe; a motion of the plane), its outlines, the points a copy is framed by and the frame of the whole. The eye's
// way over the pattern is unfold-handle.js's (growEyeWay). Pure: no DOM, no WebGL.
//
//   progress(c, tau)             how far the copy c is on its way at tau of the plan's time: 0 on its parent, 1 at rest
//   planPhases(copies, pairs)    the plan's phases (tiling.js buildPlan): the first layer seam by seam and mirror by
//                                mirror, the later layers each at once. Sets each copy's t0, t1 and phase.
//                                -> { layers, phases, T, stops }
//   packCopies(own, low, K, uv)  one mesh for the tile (own) and its K - 1 copies (low), the paper's coordinates read
//                                from each mesh's field named uv -> { off, n, pos, tri, uv }

import { TIMING, START_S } from './vendor/folding/hyperbolic/tiling.js';

const ease = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
export const progress = (c, tau) => (c.index === 0 ? 1 : tau <= c.t0 ? 0 : tau < c.t1 ? ((s) => (s > START_S ? s : 0))(ease((tau - c.t0) / (c.t1 - c.t0))) : 1);

export function planPhases(copies, pairs) {
  const layers = copies.reduce((k, c) => Math.max(k, c.depth), 0), phases = [], firstKeys = [];
  for (const c of copies) if (c.depth === 1 && !firstKeys.includes(pairs[c.pair].key)) firstKeys.push(pairs[c.pair].key);
  let t = 0;
  for (const key of firstKeys) {
    const members = copies.filter((c) => c.depth === 1 && pairs[c.pair].key === key);
    phases.push({ layer: 1, key, t0: t, t1: t + TIMING.first, copies: members.map((c) => c.index), pair: members[0].pair });
    t += TIMING.first;
  }
  const later = [];
  for (let k = 2; k <= layers; k++) later.push(Math.max(TIMING.min, TIMING.next * TIMING.decay ** (k - 2)));
  const sum = later.reduce((s, v) => s + v, 0), squeeze = sum > TIMING.later ? TIMING.later / sum : 1;
  for (let k = 2; k <= layers; k++) {
    const d = later[k - 2] * squeeze;
    phases.push({ layer: k, key: 'layer' + k, t0: t, t1: t + d, copies: copies.filter((c) => c.depth === k).map((c) => c.index), pair: -1 });
    t += d;
  }
  phases.forEach((ph, i) => { for (const c of ph.copies) { copies[c].t0 = ph.t0; copies[c].t1 = ph.t1; copies[c].phase = i; } });
  copies[0].t0 = copies[0].t1 = 0; copies[0].phase = -1;
  const total = Math.max(t, 0.5);
  return { layers, phases, T: total, stops: phases.slice(0, -1).map((ph) => ({ t: ph.t1 / total, label: '' })) };
}

export function packCopies(own, low, K, uvKey) {
  const off = new Uint32Array(K + 1);
  for (let k = 0; k < K; k++) off[k + 1] = off[k] + (k ? low.n : own.n);
  const n = off[K], m = own.tri.length + (K - 1) * low.tri.length;
  const pos = new Float32Array(3 * n), tri = new Uint32Array(m), uv = new Float32Array(2 * n);
  for (let k = 0, o = 0; k < K; k++) {
    const L = k ? low : own;
    uv.set(L[uvKey], 2 * off[k]);
    for (let i = 0; i < L.tri.length; i++) tri[o + i] = L.tri[i] + off[k];
    o += L.tri.length;
  }
  return { off, n, pos, tri, uv };
}

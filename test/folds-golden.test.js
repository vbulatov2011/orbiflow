// folds-golden.test.js — the folds of the seventeen flat tiles as the Unfold plays them, held to 1e-7 over a grid of t.
//
// src/unfold.js asks src/vendor/folding/folds/index.js createFold(group, domain, mesh, { anchor, recut: true }) (and
// tune { twist: -1 } for the Möbius band) and nothing else: these are the only folds the page plays (xx's bottle and
// 22x's cross-cap through the re-cut first, the rolls of o, ** and *x, the hinges, the discs). fold.at(t) on every
// vertex of fold.mesh at 21 times, with the stops, the duration, the double line and the colours' swap where a fold has
// them: a fingerprint of the numbers rounded to 1e-7 (integer arrays byte for byte), one per group.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { GROUPS } from '../src/vendor/folding/groups.js';
import { buildDomain, makeWarp } from '../src/vendor/folding/domain.js';
import { buildMesh } from '../src/vendor/folding/mesh.js';
import { createFold, foldMeshOptions } from '../src/vendor/folding/folds/index.js';

/** sha-256 (24 hex) of numbers rounded to 1e-7, of integer arrays byte for byte, and of everything else as it is. */
function fingerprint(value) {
  const h = createHash('sha256');
  const walk = (v) => {
    if (typeof v === 'number') { h.update(String(Math.round(v * 1e7) + 0) + ','); return; }
    if (v === null || typeof v !== 'object') { h.update(JSON.stringify(v ?? null) + ','); return; }
    if (v instanceof Uint8Array || v instanceof Uint16Array || v instanceof Uint32Array || v instanceof Int32Array) { h.update(`${v.constructor.name}${v.length}:`); h.update(new Uint8Array(v.buffer, v.byteOffset, v.byteLength)); return; }
    if (ArrayBuffer.isView(v)) { h.update('['); for (let i = 0; i < v.length; i++) walk(v[i]); h.update(']'); return; }
    if (Array.isArray(v)) { h.update('['); for (const x of v) walk(x); h.update(']'); return; }
    h.update('{'); for (const k of Object.keys(v)) { h.update(k + ':'); walk(v[k]); } h.update('}');
  };
  walk(value);
  return h.digest('hex').slice(0, 24);
}

/** The fold of the group's default tile, as src/unfold.js buildUnfold makes it. */
function pageFold(g) {
  const p = g.presets[0];
  const ok = (a) => a && a.length >= 2 && Number.isFinite(+a[0]) && Number.isFinite(+a[1]);
  const seed = [+p.seed[0], +p.seed[1]], anchor = ok(p.anchor) ? [+p.anchor[0], +p.anchor[1]] : seed.slice();
  const domain = buildDomain(g, { seed, metric: p.metric ? p.metric.slice() : undefined, warp: makeWarp(g, 0) });
  const tune = g.fold === 'mobius' ? { twist: -1 } : null;
  return createFold(g, domain, buildMesh(g, domain, foldMeshOptions(g)), tune ? { anchor, recut: true, tune } : { anchor, recut: true });
}

const TIMES = Array.from({ length: 21 }, (_, i) => i / 20);

const PINNED = {
  o: 'd6ce67fdf10749a56573ee39', 2222: '3471abaa37ecdf63c3fbd0d2', '**': '8e91110bbe42a3a0dad0b49c',
  xx: '8a9a008107a413e7e693b66c', '*x': '25ae28b730a16a4c0f20f616', 333: '4c99c5aa02def0d97cd03b10',
  '22x': '5531d00a7d8aed4510f85fa0', '22*': '2cd5fbbc3eb1cbdc24c37da2', '*2222': '8182bb013b80ca5159ca7e74',
  '2*22': '2bb3d8e0e1770954ec84c953', 442: 'e8677e4407641be3d1474f03', 632: '2de450428402219ccbc897a9',
  '3*3': '709b57beeaa4164d2a56af7d', '*333': '98d21393ea412a1fa68009ac', '4*2': '002634556a57a3d346dbb55f',
  '*442': '142ef65a9500eadea045c9a7', '*632': '860a00482f569c3005f77093',
};

test('the seventeen folds the Unfold plays, fold.at(t) on every vertex at 21 times, to 1e-7', () => {
  const got = {};
  for (const g of GROUPS) {
    const fold = pageFold(g), M = fold.mesh, q = [0, 0, 0], pos = new Float64Array(3 * M.n);
    const frames = [];
    for (const t of TIMES) {
      const F = fold.at(t);
      for (let v = 0; v < M.n; v++) { F(M.xy[2 * v], M.xy[2 * v + 1], M.cell[v], q); pos[3 * v] = q[0]; pos[3 * v + 1] = q[1]; pos[3 * v + 2] = q[2]; }
      frames.push(Float64Array.from(pos));
      if (typeof fold.doubleLine === 'function') frames.push(fold.doubleLine(t));
      if (typeof fold.mirroredAt === 'function') frames.push(fold.mirroredAt(t));
    }
    got[g.id] = fingerprint([fold.type ?? null, fold.duration, fold.stops, M.n, M.tri, M.xy, frames]);
  }
  assert.deepEqual(got, PINNED);
});

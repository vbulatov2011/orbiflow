// folding-mesh-ident.test.js — the tile's mesh as the Unfold builds it: a plain cut (the identity warp), held to 1e-7.
//
// src/unfold.js and src/vendor/folding/folds/recut.js build every flat tile with makeWarp(group, 0), the identity, so
// src/vendor/folding/mesh.js meshes a straight-edged tile every time. This holds what it gives for the seventeen
// groups' default tiles, with the density each fold asks for (folds/index.js foldMeshOptions) and the coarse one of the
// pattern's copies (tiling3d.js COPY_DENSITY): positions, triangles, pieces, the hinge tree, the outline and locate. A
// fingerprint of the numbers rounded to 1e-7 (integer arrays byte for byte), one per group, so that a failure names it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { GROUPS } from '../src/vendor/folding/groups.js';
import { buildDomain, makeWarp } from '../src/vendor/folding/domain.js';
import { buildMesh } from '../src/vendor/folding/mesh.js';
import { foldMeshOptions } from '../src/vendor/folding/folds/index.js';
import { COPY_DENSITY } from '../src/vendor/folding/tiling3d.js';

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

/** The default tile of the group, as src/unfold.js buildUnfold makes it. */
function pageTile(g) {
  const p = g.presets[0];
  return buildDomain(g, { seed: [+p.seed[0], +p.seed[1]], metric: p.metric ? p.metric.slice() : undefined, warp: makeWarp(g, 0) });
}

/** What a mesh gives its users, the functions read on a grid. */
function meshFacts(mesh, domain) {
  const loc = [];
  for (let a = 0; a <= 12; a++) for (let b = 0; b <= 12; b++) loc.push(mesh.locate(domain.seed[0] + (a / 6 - 1) * domain.size, domain.seed[1] + (b / 6 - 1) * domain.size));
  return {
    n: mesh.n, m: mesh.m, xy: mesh.xy, tri: mesh.tri, cell: mesh.cell, triCell: mesh.triCell, root: mesh.root, bbox: mesh.bbox,
    cells: mesh.cells.map((c) => ({ index: c.index, g: c.g, parity: c.parity, poly: c.poly, area: c.area, parent: c.parent, depth: c.depth, hinge: c.hinge, cellId: c.cellId })),
    boundary: mesh.boundary, creases: mesh.creases, loc,
  };
}

const PINNED = {
  o: '93399725a736ae4afdb1cab1', 2222: '6bc4394887c3dc6328f49cca', '**': '93c821bd06ce3c745cee92e5',
  xx: '490206f302a66eb64350f086', '*x': '3ecce84c18e38d562f32f36a', 333: '1a39634c2bba79502a353333',
  '22x': '1e2cfa512b72b4da62e070b7', '22*': '337b0f96bc6f7a346798a837', '*2222': '79a78558a6315ff0f571125f',
  '2*22': '8aaaf59c6ad95742cb927667', 442: '787db9a356b43ba31ce86d4d', 632: 'c15fc39158d62e1fa25e8c1f',
  '3*3': '07107b96adacf1cccac14e82', '*333': '5e446de8b257f8e6ceeabe6b', '4*2': '1a32bbc29f3af13a834da7a5',
  '*442': 'afea9187ca15453beb6a25d3', '*632': '0cc9b2bb4e2ce1c461f20cff',
};

test('the Unfold meshes a plain cut: the identity warp on every default tile', () => {
  for (const g of GROUPS) {
    const d = pageTile(g);
    assert.equal(d.warp.amp, 0, g.id);
    assert.equal(d.warp.identity, true, g.id);
    assert.deepEqual(d.seedActual, d.seed, `${g.id}: the warped seed is the seed`);
  }
});

test('the meshes of the seventeen default tiles, at the fold\'s density and the copies\', to 1e-7', () => {
  const got = {};
  for (const g of GROUPS) {
    const d = pageTile(g);
    const fine = buildMesh(g, d, foldMeshOptions(g)), coarse = buildMesh(g, d, { density: g.kaleido ? COPY_DENSITY.kaleido : COPY_DENSITY.grid });
    got[g.id] = fingerprint([meshFacts(fine, d), meshFacts(coarse, d)]);
  }
  assert.deepEqual(got, PINNED);
});

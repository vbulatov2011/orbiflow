import test from 'node:test';
import assert from 'node:assert/strict';
import { defaultState, geometry } from '../src/tree.js';
import { doubleDomain } from '../src/double-domain.js';
import { createDoubleMesh } from '../src/double-mesh.js';

const st = defaultState([], 2);
const domain = doubleDomain({ kind: 'H', st, geo: geometry(st) });

test('the closed oo sheet has two handles, no open edges and continuous normals at every cut', () => {
  const { pos, tri, norm } = createDoubleMesh(domain).at(1);
  const seen = new Map(), weld = [], edges = new Map();
  // Positions must coincide exactly, even though each side owns its own UV.
  for (let j = 0; j < pos.length; j += 3) {
    const key = pos[j] + ',' + pos[j + 1] + ',' + pos[j + 2];
    if (!seen.has(key)) seen.set(key, j);
    const i = seen.get(key);
    if (i !== j) assert.deepEqual(norm.subarray(i, i + 3), norm.subarray(j, j + 3));
    weld.push(i / 3);
  }
  for (let j = 0; j < tri.length; j += 3) for (let k = 0; k < 3; k++) {
    const a = weld[tri[j + k]], b = weld[tri[j + (k + 1) % 3]];
    assert.notEqual(a, b);
    const id = Math.min(a, b) * weld.length + Math.max(a, b);
    const count = edges.get(id) || 0;
    edges.set(id, count + 1);
  }
  for (const n of edges.values()) assert.equal(n, 2);
  assert.equal(seen.size - edges.size + tri.length / 3, -2, 'Euler characteristic of a double torus');
});

test('the same oo ink stays on the sheet through a fold, a reverse and the exact disc landing', () => {
  const fold = createDoubleMesh(domain), start = fold.at(1);
  const { pos, norm, uv, tri } = start;
  assert.ok(pos instanceof Float32Array && norm instanceof Float32Array && uv instanceof Float32Array);
  assert.ok(tri instanceof Uint16Array);
  assert.equal(uv.length * 3, 2 * pos.length);
  assert.equal(norm.length, pos.length);
  assert.ok(tri.every((i) => 3 * i < pos.length));
  const closed = pos.slice(), ink = uv.slice();
  for (const t of [1, 0.85, 0.6, 0.4, 0.26, 0.2, 0.1, 0.01, 0, 0.4, 1, 0]) {
    const frame = fold.at(t);
    assert.equal(frame, fold.at(t));
    assert.equal(frame.pos, pos); assert.equal(frame.norm, norm);
    assert.equal(frame.tri, tri); assert.equal(frame.uv, uv);
    assert.deepEqual(uv, ink);
    let reach = 0;
    for (let j = 0, k = 0; j < pos.length; j += 3, k += 2) {
      reach = Math.max(reach, Math.hypot(pos[j], pos[j + 1], pos[j + 2]));
      assert.ok(Math.abs(Math.hypot(norm[j], norm[j + 1], norm[j + 2]) - 1) < 1e-6);
      if (!t) {
        assert.equal(pos[j], uv[k]); assert.equal(pos[j + 1], uv[k + 1]); assert.equal(pos[j + 2], 0);
        assert.equal(norm[j + 2], 1);
      }
    }
    assert.ok(reach > 0.8 && reach <= 1.000001);
    if (t === 1) assert.deepEqual(pos, closed);
  }
});

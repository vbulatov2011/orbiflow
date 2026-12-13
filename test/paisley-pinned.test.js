// paisley-pinned.test.js — the Unfold's print is Paisley's table, for every group the page can unfold.
//
// src/vendor/folding/patterns/paisley.js draws the marks its search once grew (GROWN), looked up by the group's default
// tile (WINNERS); the search itself ran only for a tile that is not in the table. src/unfold.js asks
// printFor(BY_ID[id], 'paisley') for the seventeen groups alone, so the table is all the page ever draws: these tests
// hold that, and the marks and the print they make, to 1e-7 (a fingerprint of the numbers rounded there, so that the
// last bit of a machine's Math cannot move it while a change of the code does).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { GROUPS } from '../src/vendor/folding/groups.js';
import { find } from '../src/vendor/folding/patterns/paisley.js';
import { printFor, printUniforms, DEFAULT_PATTERN } from '../src/vendor/folding/pattern.js';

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

test('every group the page can unfold finds its tile in the table: no search runs', () => {
  assert.equal(GROUPS.length, 17);
  for (const g of GROUPS) {
    const { shapes, info } = find(g);
    assert.equal(info.seated, 'tile', `${g.id}: the big comma sits in the default tile`);
    assert.equal(info.pinned, true, `${g.id}: the marks come from GROWN`);
    assert.ok(Array.isArray(info.won) && info.won[0] === g.reps.length, `${g.id}: its row of WINNERS`);
    assert.ok(shapes.length >= 2 && shapes.length === info.marks && shapes.every((s) => s.hole === false && s.pts.length > 20), `${g.id}: the grown marks`);
  }
});

test('the pinned marks of the seventeen tiles, to 1e-7', () => {
  const all = GROUPS.map((g) => { const { shapes, info } = find(g); return [g.id, shapes.map((s) => s.pts.flat()), info]; });
  assert.equal(fingerprint(all), '202c19fd2dc17768e8296da7', 'the marks or their numbers changed');
});

test('the print the Unfold draws: Paisley for each group, the same object each time, mode 3 for the shader', () => {
  assert.equal(DEFAULT_PATTERN, 'paisley');
  const prints = [];
  for (const g of GROUPS) {
    const pr = printFor(g, DEFAULT_PATTERN);
    assert.ok(pr && pr.kind === 'shapes' && pr.key === 'paisley', `${g.id}: a shape print`);
    assert.equal(printFor(g, 'paisley'), pr, `${g.id}: cached`);
    assert.equal(printFor(g, 'none'), null, `${g.id}: no print for 'none'`);
    const U = printUniforms(pr);
    assert.equal(U.mode, 3, `${g.id}: the shader's mode of a shape print`);
    assert.equal(printUniforms(pr).tex, U.tex, `${g.id}: the texture is baked once`);
    const L = Math.max(Math.hypot(g.e1[0], g.e1[1]), Math.hypot(g.e2[0], g.e2[1]));
    const tone = [];
    for (let i = 0; i <= 16; i++) for (let j = 0; j <= 16; j++) {
      const x = g.center[0] + (i / 8 - 1) * 1.3 * L + 0.000137, y = g.center[1] + (j / 8 - 1) * 1.3 * L + 0.000291;
      tone.push(pr.tone(x, y), pr.margin(x, y));
    }
    prints.push([g.id, pr.polys.map((p) => p.pts), pr.cell, pr.size, tone, U.A, U.I, U.O, U.tex.size, U.tex.range, U.tex.data]);
  }
  assert.equal(fingerprint(prints), '6e2af38a0b96479adbda4d04', 'the prints changed');
  const U0 = printUniforms(null);
  assert.equal(U0.mode, 0);
});

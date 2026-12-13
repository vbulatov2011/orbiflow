// The GL tape (tools/plan-tape.mjs): its canonical form, its digest, its differ, the stand-in's refusals, the device
// rows against the page's own classifier, the pair schedule against an enumeration of its own, and three cells that
// play twice to the same tape. Node only, a few seconds.

import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { fnum, inum, describeFloats, describeData, enumName, createTape, createTapeGL, digestOfLines, diffTapes, readShaderInterface } from '../tools/lib/gl-tape.mjs';
import { DEVICE_ROWS, PAIR_AXES, allowPair, CLOCKS_AXES, allowClocks, allCells, pickCells, resolveCell } from '../tools/lib/tape-cells.mjs';
import { playAll } from '../tools/plan-tape.mjs';
import { classifyGpu } from '../src/governor.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

test('the canonical form: a float as the card takes it, an integer as an integer, a constant by its name', () => {
  assert.equal(fnum(0.1), '0.100000001');           // (0.1 as a 32-bit float)
  assert.equal(fnum(1 / 3), '0.333333343');
  assert.equal(fnum(-0), '-0');
  assert.equal(fnum(0), '0');
  assert.equal(fnum(NaN), 'NaN');
  assert.equal(fnum(2.5), '2.5');
  assert.equal(fnum(1e40), 'Infinity');               // (over a float's range)
  assert.equal(fnum(16777217), '16777216');           // (an integer a float cannot hold)
  assert.equal(inum(3.9), '3');
  assert.equal(inum(-1.5), '-1');
  assert.equal(describeFloats([1, 2.5, 0.1]), '[1,2.5,0.100000001]');
  assert.equal(describeFloats(new Float64Array([0.1])), describeFloats(new Float32Array([0.1])));
  assert.match(describeFloats(new Float32Array(17)), /^f32\[17\]#[0-9a-f]{16}$/);
  assert.notEqual(describeFloats(new Float32Array(17)), describeFloats(new Float32Array(17).fill(1)));
  assert.equal(describeData(new Uint16Array([1, 2, 3])), 'u16[1,2,3]');
  assert.match(describeData(new Uint8Array(4096)), /^u8\[4096\]#[0-9a-f]{16}$/);
  assert.equal(describeData(64), 'size:64');
  assert.throws(() => describeData({}), /cannot describe/);
  assert.equal(enumName(0x0DE1), 'TEXTURE_2D');
  assert.equal(enumName(0x84C0 + 3), 'TEXTURE3');
  const tape = createTape({ keep: true });
  const gl = createTapeGL({ tape });
  const t = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, 64, 32, 0, gl.RGBA, gl.HALF_FLOAT, null);
  const f = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, f);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
  assert.deepEqual(tape.lines, [
    'g1|createTexture() -> tex1[unset]',
    'g1|bindTexture(TEXTURE_2D, tex1[unset])',
    'g1|texImage2D(TEXTURE_2D, 0, RGBA16F, 64, 32, 0, RGBA, HALF_FLOAT, null)',
    'g1|createFramebuffer() -> fbo1',
    'g1|bindFramebuffer(FRAMEBUFFER, fbo1[empty])',
    'g1|framebufferTexture2D(FRAMEBUFFER, COLOR_ATTACHMENT0, TEXTURE_2D, tex1[64x32 RGBA16F], 0)',
  ]);
});

test('a program by the hash of its sources, a uniform by its name and value, and what a card would refuse', () => {
  const tape = createTape({ keep: true });
  const gl = createTapeGL({ tape });
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const p = gl.createProgram();
  gl.attachShader(p, sh(gl.VERTEX_SHADER, '#version 300 es\nin vec2 aPos;\nvoid main(){gl_Position=vec4(aPos,0.,1.);}'));
  gl.attachShader(p, sh(gl.FRAGMENT_SHADER, '#version 300 es\nprecision highp float;\nuniform sampler2D uTex;\nuniform vec2 uTexel;\nuniform float uK[4];\nout vec4 o;\nvoid main(){o=texture(uTex,uTexel)*uK[0];}'));
  gl.linkProgram(p);
  gl.useProgram(p);
  gl.uniform2f(gl.getUniformLocation(p, 'uTexel'), 0.1, 0.25);
  gl.uniform1fv(gl.getUniformLocation(p, 'uK'), [1, 2, 3, 4]);
  gl.uniform1f(gl.getUniformLocation(p, 'uTex'), 1);     // (a sampler is set with an integer: a card refuses this)
  const lines = tape.lines.join('\n');
  assert.match(lines, /linkProgram\(prog1:unlinked\) = [0-9a-f]{8}/);
  assert.match(lines, /uniform2f\(uTexel@prog1:[0-9a-f]{8}, 0\.100000001, 0\.25\)/);
  assert.match(lines, /uniform1fv\(uK@prog1:[0-9a-f]{8}, \[1,2,3,4\]\)/);
  assert.match(lines, /uniform1f\(uTex@prog1:[0-9a-f]{8}, 1\) !INVALID_OPERATION\(sampler2D set as f\)/);
  assert.equal(tape.stats().faults, 1);
  assert.equal(gl.getError(), gl.INVALID_OPERATION);
  assert.deepEqual(readShaderInterface('uniform vec3 a, b[2]; uniform Block { float x; } blk;').uniforms.map((u) => u.name + u.size), ['a1', 'b2']);
});

test('the stand-in refuses what it does not know, and keeps the refusal where a try would swallow it', () => {
  const tape = createTape();
  const gl = createTapeGL({ tape });
  assert.throws(() => gl.compressedTexImage2D(), /does not know WebGL2's compressedTexImage2D/);
  assert.throws(() => gl.getExtension('WEBGL_compressed_texture_astc'), /an extension the stand-in has not been taught/);
  assert.throws(() => gl.getParameter(0x0B21), /a parameter the stand-in has not been taught/);
  assert.throws(() => gl.uniform1f(), /was called with 0 arguments and takes 2/);
  assert.throws(() => gl.drawArrays(gl.TRIANGLES, 0, 3, 1), /teach it the overload/);
  try { gl.makeXRCompatible(); } catch { /* an engine's try */ }
  assert.ok(tape.refusals.length >= 4);
  assert.ok(tape.refusals.some((r) => /makeXRCompatible/.test(r)));
});

test('the digest is the SHA-256 of the lines, however they were fed; the differ shows where two tapes part', () => {
  const a = createTape({ keep: true });
  const lines = [];
  for (let i = 0; i < 4000; i++) lines.push(`g1|uniform1f(u@prog${i % 7}, ${fnum(i / 7)})${'x'.repeat(i % 50)}`);
  for (const l of lines) a.push(l);
  assert.equal(a.digest(), digestOfLines(lines));
  assert.equal(a.digest(), a.digest());
  const b = lines.slice();
  b.splice(2000, 0, '# picture 12');
  b[2101] = 'g1|drawArrays(TRIANGLES, 0, 3)';
  assert.notEqual(digestOfLines(b), digestOfLines(lines));
  const d = diffTapes(lines, b, { context: 10 });
  assert.equal(d.same, false);
  assert.equal(d.at, 2000);
  assert.match(d.text, /the tapes part at line 2001/);
  assert.equal(d.text.split('\n').filter((l) => /^ {4} +\d+ {2}/.test(l)).length, 10);   // (the ten lines before)
  assert.deepEqual(diffTapes(lines, lines.slice()), { same: true, at: -1, text: '' });
  const e = diffTapes([...lines.slice(0, 50), '# picture 3', 'g1|flush()'], [...lines.slice(0, 50), '# picture 3', 'g1|finish()']);
  assert.match(e.text, /after the mark "# picture 3"/);
});

test('every device row the page can give is what the page\'s classifier says of it; the others are dressed', () => {
  for (const [id, row] of Object.entries(DEVICE_ROWS)) {
    const isPhone = row.form === 'phone', isTouch = row.form !== 'desk';
    const said = classifyGpu(row.caps.debugRendererInfo === false ? '' : row.caps.renderer, { isPhone, isTouch, maxTextureSize: row.caps.maxTextureSize }).gpuClass;
    if (row.dress) assert.notEqual(said, row.klass, `${id} is dressed, and a renderer gives its class: use the renderer`);
    else assert.equal(said, row.klass, id);
  }
  const spec = Object.values(DEVICE_ROWS).filter((r) => r.spec);
  assert.equal(spec.length, 18);
  assert.equal(new Set(spec.map((r) => r.form + '|' + r.klass)).size, 18);
});

/**
 * The pair check, written here apart from tape-cells.mjs: the legal rows of the product (what allowPair lets stand),
 * projected onto every two columns, against the pairs the schedule's cells hold. Gives the pairs left out.
 */
function missingPairs(rows, AXES = PAIR_AXES, allow = allowPair) {
  const names = Object.keys(AXES);
  const key = (a, x, b, y) => `${a}:${x}/${b}:${y}`;
  const valid = new Set();
  const idx = new Array(names.length).fill(0), row = {};
  for (;;) {
    for (let i = 0; i < names.length; i++) row[names[i]] = AXES[names[i]][idx[i]];
    if (allow(row)) for (let a = 0; a < names.length; a++) for (let b = a + 1; b < names.length; b++) valid.add(key(names[a], row[names[a]], names[b], row[names[b]]));
    let i = names.length - 1;
    while (i >= 0 && ++idx[i] === AXES[names[i]].length) { idx[i] = 0; i--; }
    if (i < 0) break;
  }
  const held = new Set();
  for (const r of rows) for (let a = 0; a < names.length; a++) for (let b = a + 1; b < names.length; b++) held.add(key(names[a], r[names[a]], names[b], r[names[b]]));
  return { valid, missing: [...valid].filter((k) => !held.has(k)) };
}

test('the pair schedule holds every valid pair of its six inputs, and the check sees a pair taken away', () => {
  const rows = allCells().filter((c) => c.why.startsWith('pairs:'));
  for (const r of rows) assert.ok(allowPair(r), `a pair cell the rules do not allow: ${r.id}`);
  const { valid, missing } = missingPairs(rows);
  assert.ok(valid.size > 2000, `${valid.size} valid pairs`);
  assert.deepEqual(missing, [], `${missing.length} valid pairs no cell holds`);
  // the only row of some pair, taken away, is seen
  const names = Object.keys(PAIR_AXES);
  const holders = new Map();
  rows.forEach((r, i) => { for (let a = 0; a < names.length; a++) for (let b = a + 1; b < names.length; b++) { const k = `${names[a]}:${r[names[a]]}/${names[b]}:${r[names[b]]}`; if (!holders.has(k)) holders.set(k, []); holders.get(k).push(i); } });
  const lone = [...holders.entries()].filter(([, at]) => at.length === 1);
  assert.ok(lone.length > 0);
  for (const [k, [at]] of [lone[0], lone[Math.floor(lone.length / 2)], lone[lone.length - 1]]) {
    const spoiled = rows.filter((_, i) => i !== at);
    assert.ok(missingPairs(spoiled).missing.includes(k), `the check did not see ${k} taken away`);
  }
});

test('the Clocks\' pair schedule holds every valid pair of its five inputs', () => {
  const rows = allCells().filter((c) => c.engine === 'clocks' && c.why.startsWith('clocks pairs:'));
  assert.ok(rows.length >= CLOCKS_AXES.view.length * CLOCKS_AXES.motion.length);
  const { valid, missing } = missingPairs(rows, CLOCKS_AXES, allowClocks);
  assert.ok(valid.size > 500, `${valid.size} valid pairs`);
  assert.deepEqual(missing, []);
  assert.ok(missingPairs(rows.slice(1), CLOCKS_AXES, allowClocks).missing.length > 0 || missingPairs(rows.slice(0, -1), CLOCKS_AXES, allowClocks).missing.length > 0);
});

test('the quick set and every cell resolve; ids are unique', () => {
  const cells = allCells();
  assert.equal(new Set(cells.map((c) => c.id)).size, cells.length);
  for (const c of cells) resolveCell(c);
  const quick = pickCells('quick');
  assert.ok(quick.length >= 30 && quick.length <= 60, `${quick.length} quick cells`);
});

test('four cells (three of the Fluid and the Jets, one of the Clocks) play twice to the same tape, each in a thread of its own', async () => {
  const cells = [
    { engine: 'fluid', device: 'tablet-tablet_high', level: 1, view: 'H-funnel-uhp', motion: 'finger', print: 'jets', theme: 'dark' },
    { engine: 'fluid', device: 'desk-desktop_high', level: 0, view: 'E-wide', motion: 'zoom', print: 'fluid', theme: 'light' },
    { engine: 'fluid', device: 'phone-mobile_mid', level: 'auto', view: 'S-globe', motion: 'play16', print: 'jets', theme: 'dark' },
    { engine: 'clocks', device: 'tablet-tablet_high', level: 0, view: 'E-riemann', motion: 'drag', print: 'scrolls', theme: 'light' },
  ].map((c) => ({ ...c, id: resolveCell(c).id }));
  const one = await playAll(cells, { root: ROOT, jobs: 4 });
  const two = await playAll(cells, { root: ROOT, jobs: 4 });
  for (const c of cells) {
    const x = one.get(c.id), y = two.get(c.id);
    assert.ok(x.ok, `${c.id}: ${x.error}`);
    assert.ok(y.ok, `${c.id}: ${y.error}`);
    assert.equal(x.digest, y.digest, c.id);
    assert.ok(x.stats.draws > 50, `${c.id} drew ${x.stats.draws}`);
    assert.equal(x.stats.faults, 0, `${c.id}: calls a card would refuse`);
  }
});

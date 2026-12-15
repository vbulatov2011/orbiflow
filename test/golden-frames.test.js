// Golden frames (tools/golden-frames.mjs), without a browser: the arithmetic of the grid, the pixels' number, the cells
// and their motions as plain data, the classes against the page's own rule, a record written and read, and the compare
// with its tolerance; and the command itself where it needs no browser. What a browser must show is shown where one
// is: two records of one build that are the same, and a spoiled constant that is found (the tool's head has both).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import {
  GRID, Q, DEFAULT_TOL, makeEye, gridsApart, packLight, unpackLight, gridOfText,
  SURFACES, MOTIONS, SAMPLE_MOTIONS, SETTLE, framesOf, safeSig, sigOfSafe, cellId, cellOf, hashOf, HIS_VIEWS, sampleOf, fullOf, cellsOfPlans, planDiff,
  CLASSES, flagsOf, classOf, judgeCell, recordOf, openRecord, compareCell, compareRecords, verdictOf, tableText, keptFrames,
  OWNED, goldenOwn, goldenPage, pageScript,
} from '../tools/lib/golden.mjs';
import { DEVICES } from '../tools/lib/devices.mjs';
import { classifyGpu } from '../src/governor.js';

const EYE = makeEye();
/** A picture w by h of one colour, or of what `at(x, y)` gives: RGBA bytes. */
const picture = (w, h, at) => { const d = new Uint8ClampedArray(4 * w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const c = typeof at === 'function' ? at(x, y) : at; d.set([c[0], c[1], c[2], 255], 4 * (y * w + x)); } return d; };
const near = (a, b, eps, what) => assert.ok(Math.abs(a - b) <= eps, `${what}: ${a}, expected ${b} within ${eps}`);

test('the eye: white, black and the primaries have the CIELAB they are known by', () => {
  const lab = (r, g, b) => EYE.lab(EYE.LIN[r], EYE.LIN[g], EYE.LIN[b]);
  const is = (got, want, what) => got.forEach((v, i) => near(v, want[i], 0.15, `${what}[${i}]`));
  is(lab(255, 255, 255), [100, 0, 0], 'white');
  is(lab(0, 0, 0), [0, 0, 0], 'black');
  is(lab(255, 0, 0), [53.24, 80.09, 67.2], 'red');
  is(lab(0, 255, 0), [87.73, -86.18, 83.18], 'green');
  is(lab(0, 0, 255), [32.3, 79.19, -107.86], 'blue');
  is(lab(119, 119, 119), [50.03, 0, 0], 'the middle gray');
  // the curve of sRGB: its two ends, the knee, and the light of the middle gray
  assert.equal(EYE.LIN[0], 0); assert.equal(EYE.LIN[255], 1);
  near(EYE.LIN[10], 10 / 255 / 12.92, 1e-12, 'below the knee'); near(EYE.LIN[188], 0.5029, 5e-4, '188 is half the light');
});

test('the grid: every pixel is in one cell, and a cell is the mean of its pixels in linear light', () => {
  // the edges of 10 pixels on 4 cells, and of the grid's own sizes on a pane of the laptop's and of a phone's
  assert.deepEqual([...EYE.edges(10, 4)], [0, 2, 5, 7, 10]);
  for (const [px, n] of [[1705, GRID.w], [1082, GRID.h], [443, GRID.w], [771, GRID.h], [47, 48], [3, 48]]) {
    const e = EYE.edges(px, n);
    assert.equal(e[0], 0); assert.equal(e[n], px);
    for (let i = 0; i < n; i++) assert.ok(e[i + 1] >= e[i] && e[i + 1] - e[i] <= Math.ceil(px / n), `${px} on ${n}, cell ${i}`);
  }
  // 4 by 2 pixels on 2 by 1 cells: the left half white, the right half black and white in turn
  const d = picture(4, 2, (x, y) => (x < 2 ? [255, 255, 255] : (x + y) % 2 ? [255, 255, 255] : [0, 0, 0]));
  const g = EYE.grid(d, 4, 2, 2, 1, Q);
  assert.equal(g.length, 6);
  assert.deepEqual([...g.subarray(0, 3)], [10000, 0, 0]);
  // half the light is L 76.07: the mean is taken of the light, not of the bytes (the byte 128 is L 53.59)
  near(g[3] / Q, 76.07, 0.02, 'half white');
  near(g[4] / Q, 0, 0.02, 'a'); near(g[5] / Q, 0, 0.02, 'b');
  // rows first: of 2 by 2 cells the second is the top right
  const q = EYE.grid(picture(2, 2, (x, y) => (x === 1 && y === 0 ? [255, 0, 0] : [0, 0, 0])), 2, 2, 2, 2, Q);
  assert.deepEqual([q[0], q[9]], [0, 0]);
  near(q[3] / Q, 53.24, 0.02, 'the red cell'); near(q[4] / Q, 80.09, 0.05, 'its a');
  // a cell that is not a whole number of pixels wide: 5 pixels on 2 cells are 2 and 3
  const u = EYE.grid(picture(5, 1, (x) => (x < 2 ? [255, 255, 255] : x === 2 ? [255, 255, 255] : [0, 0, 0])), 5, 1, 2, 1, Q);
  assert.equal(u[0], 10000);
  near(u[3] / Q, EYE.lab(1 / 3, 1 / 3, 1 / 3)[0], 0.01, 'a third of the light');
  // a picture narrower than its grid: the cells with no pixel are black, and nothing is divided by nothing
  const thin = EYE.grid(picture(1, 1, [255, 255, 255]), 1, 1, 2, 1, Q);
  assert.ok([...thin].every(Number.isFinite));
  assert.deepEqual([...thin], [0, 0, 0, 10000, 0, 0]);
  // each number is rounded to its hundredth, up as well as down: colours whose three numbers end above and below a half
  const ups = [0, 0, 0], downs = [0, 0, 0];
  for (const c of [[200, 30, 90], [12, 160, 77], [250, 240, 20], [90, 90, 200], [33, 77, 11], [140, 20, 220], [5, 5, 60], [222, 111, 55]]) {
    const got = EYE.grid(picture(3, 2, c), 3, 2, 1, 1, Q), want = EYE.lab(EYE.LIN[c[0]], EYE.LIN[c[1]], EYE.LIN[c[2]]).map((v) => v * Q);
    want.forEach((v, k) => { assert.equal(got[k], Math.round(v), `${c} [${k}]`); const part = v - Math.floor(v); if (part > 0.5 && part < 0.99) ups[k]++; if (part > 0.01 && part < 0.5) downs[k]++; });
  }
  assert.ok(ups.every((n) => n > 0) && downs.every((n) => n > 0), `rounded up ${ups}, down ${downs}`);
  // kept to a hundredth: one level of one pixel in a cell of 660 does not show, a pixel gone white does
  const flat = picture(22, 30, [40, 40, 40]), one = picture(22, 30, (x, y) => (x === 5 && y === 5 ? [41, 40, 40] : [40, 40, 40])), speck = picture(22, 30, (x, y) => (x === 5 && y === 5 ? [255, 255, 255] : [40, 40, 40]));
  const cell = (p) => EYE.grid(p, 22, 30, 1, 1, Q);
  assert.equal(gridsApart(cell(flat), cell(one)).max, 0);
  assert.ok(gridsApart(cell(flat), cell(speck)).max > 0.5, `a white pixel in a dark cell: ${gridsApart(cell(flat), cell(speck)).max}`);
});

test('the pixels\' number: MurmurHash3 of the bytes, which one changed byte changes', () => {
  // (the known answers of MurmurHash3 x86 32, seed 0)
  assert.equal(EYE.hash(new Uint8Array(0)), '00000000');
  assert.equal(EYE.hash(new Uint8Array([0, 0, 0, 0])), '2362f9de');
  assert.equal(EYE.hash(new Uint8Array([0x21, 0x43, 0x65, 0x87])), 'f55b516b');
  assert.equal(EYE.hash(new Uint8Array([0xff, 0xff, 0xff, 0xff])), '76293b50');
  const a = picture(64, 48, (x, y) => [x * 3, y * 5, (x * y) % 251]), seen = new Set([EYE.hash(a)]);
  for (const i of [0, 1, 2, 5000, 4 * 64 * 48 - 2]) { const b = a.slice(); b[i] ^= 1; seen.add(EYE.hash(b)); }
  // two changes that a sum, or a number made word by word without mixing, would take for none
  const c = a.slice(); c[3] ^= 0x80; c[7] ^= 0x80; seen.add(EYE.hash(c));
  const s = a.slice(); [s[0], s[4]] = [s[4], s[0]]; seen.add(EYE.hash(s));
  assert.equal(seen.size, 8);
  // a view into a larger buffer is read from its own start
  const big = new Uint8Array(24); big.set([0x21, 0x43, 0x65, 0x87], 8);
  assert.equal(EYE.hash(big.subarray(8, 12)), 'f55b516b');
});

test('two grids apart: the largest distance of a cell, where it is, and how many are over the tolerance', () => {
  const a = new Int16Array(3 * 6), b = a.slice();
  assert.deepEqual(gridsApart(a, b), { max: 0, at: -1, over: 0 });
  b[3 * 4] = 300; b[3 * 4 + 1] = 400;                       // cell 4: 3 in L and 4 in a, which is 5
  b[3 * 1 + 2] = 1;                                         // cell 1: a hundredth in b
  assert.deepEqual(gridsApart(a, b), { max: 5, at: 4, over: 2 });
  assert.deepEqual(gridsApart(a, b, { tol: 0.01 }), { max: 5, at: 4, over: 1 });        // (a hundredth is not more than a hundredth)
  assert.deepEqual(gridsApart(a, b, { tol: 5 }), { max: 5, at: 4, over: 0 });           // (nor five more than five)
  assert.deepEqual(gridsApart(a, b, { tol: 4.99 }), { max: 5, at: 4, over: 1 });
  assert.equal(gridsApart(a, new Int16Array(3)).max, Infinity);
});

test('grids go to text and come back as they were', () => {
  const g1 = Int16Array.from({ length: 3 * GRID.w * GRID.h }, (_, i) => ((i * 7919) % 20001) - 10000), g2 = g1.map((v) => -v);
  const back = unpackLight(packLight([g1, g2]));
  assert.equal(back.length, g1.length + g2.length);
  assert.deepEqual(back.subarray(0, g1.length), g1);
  assert.deepEqual(back.subarray(g1.length), g2);
  // as the page hands one over: the bytes of the numbers, the low one first
  assert.deepEqual([...gridOfText(Buffer.from([0x10, 0x27, 0xff, 0xff, 0x00, 0x80]).toString('base64'))], [10000, -1, -32768]);
  // a hundred frames at rest are little longer than one
  assert.ok(packLight(Array.from({ length: 100 }, () => g1)).length < 3 * packLight([g1]).length);
});

test('a motion is its frames: which are kept, what the hand does, and where', () => {
  const kept = (m) => framesOf(m).filter((s) => s.rec), acts = (m, name) => framesOf(m).filter((s) => s.a && s.a[0] === name);
  const parts = (m) => { const out = []; for (const s of framesOf(m)) { const l = out[out.length - 1]; if (l && l[0] === s.ph && l[2] === !!s.rec) l[1]++; else out.push([s.ph, 1, !!s.rec]); } return out.map(([ph, n, rec]) => `${ph} ${n}${rec ? '' : ' unseen'}`).join(', '); };
  assert.equal(parts('rest'), `load 20, settle ${SETTLE - 20} unseen, rest 20`);
  assert.equal(parts('drag'), `settle ${SETTLE} unseen, rest 4, drag 42, coast 30`);
  assert.equal(parts('dragfast'), `settle ${SETTLE} unseen, rest 4, drag 18, coast 44`);
  assert.equal(parts('play'), `settle ${SETTLE} unseen, rest 4, play 60`);
  assert.equal(parts('zoom'), `settle ${SETTLE} unseen, rest 4, zoom-in 36, zoom-out 36, rest 14`);
  assert.equal(parts('zoom8'), `settle ${SETTLE} unseen, rest 4, zoom-in 70, rest 20`);
  assert.equal(parts('slider'), `settle ${SETTLE} unseen, rest 6, slide 6, held 12, let-go 1, rest 24`);
  // a drag: down, forty moves of one length along one line, up where the last move was
  const d = framesOf('drag').filter((s) => s.a).map((s) => s.a);
  assert.deepEqual(d[0], ['down', 0.25, 0.5]); assert.deepEqual(d[41], ['up', 0.75, 0.56]); assert.deepEqual(d[40], ['move', 0.75, 0.56]);
  assert.equal(d.length, 42);
  for (let i = 1; i <= 40; i++) { near(d[i][1], 0.25 + (0.5 * i) / 40, 1e-5, `x of move ${i}`); near(d[i][2], 0.5 + (0.06 * i) / 40, 1e-5, `y of move ${i}`); }
  // the fast one is nearly four times as fast, and stays inside the pane
  const f = acts('dragfast', 'move').map((s) => s.a);
  near((f[15][1] - f[0][1]) / 15, 0.0475, 1e-5, 'a fast step'); assert.ok(f.every((m) => m[1] > 0 && m[1] < 1 && m[2] > 0 && m[2] < 1));
  // Play is pressed once, at its pace
  assert.deepEqual(acts('play', 'play').map((s) => s.a), [['play', 4]]);
  assert.deepEqual(acts('play1', 'play').map((s) => s.a), [['play', 1]]);
  assert.deepEqual(acts('play16', 'play').map((s) => s.a), [['play', 16]]);
  // the zoom goes in and comes back to where it was; the long one ends at 8
  const z = acts('zoom', 'pinch').map((s) => s.a[1]);
  near(z.reduce((t, v) => t + v, 0), 0, 1e-9, 'in and out'); near(Math.exp(z.slice(0, 36).reduce((t, v) => t + v, 0)), 2.945, 0.001, 'how far in');
  near(Math.exp(acts('zoom8', 'pinch').reduce((t, s) => t + s.a[1], 0)), 8, 0.001, 'to 8');
  // a slider: six steps, one a frame, then let go
  assert.deepEqual(framesOf('slider').filter((s) => s.a).map((s) => s.a), [['cut'], ...[1, 2, 3, 4, 5, 6].map((k) => ['slider', k]), ['slider-end']]);
  assert.deepEqual(framesOf('slider')[0], { ph: 'settle', rec: false, a: ['cut'] });
  // every motion's frames are fresh ones (a still asked of one cell is not asked of the next), and each keeps some
  for (const m of Object.keys(MOTIONS)) { assert.notEqual(framesOf(m)[0], framesOf(m)[0]); assert.ok(kept(m).length >= 40, m); assert.ok(framesOf(m).every((s) => typeof s.ph === 'string' && s.ph)); }
  assert.throws(() => framesOf('wobble'), /no such motion: wobble/);
});

test('a cell has a name a shell takes, which says its address', () => {
  assert.equal(safeSig('*532'), 'star532'); assert.equal(safeSig('5.'), '5dot'); assert.equal(safeSig('*.'), 'stardot');
  for (const sig of ['3333', '*532', '5.', '.', '*.', '23i', 'x', 'oo', '2*2', '*22i', 'ix']) { assert.equal(sigOfSafe(safeSig(sig)), sig); assert.match(safeSig(sig), /^[A-Za-z0-9]+$/); }
  const c = cellOf('star532-stereo-jets-zoom');
  assert.deepEqual(c, { sig: '*532', chart: 'stereo', print: 'jets', motion: 'zoom', id: 'star532-stereo-jets-zoom', hash: 'k=*532&chart=stereo&print=jets' });
  assert.equal(cellId(c), c.id);
  assert.equal(hashOf({ sig: 'x', motion: 'rest' }), 'k=x');
  assert.equal(cellOf('x-any-any-rest').hash, 'k=x');
  assert.equal(hashOf({ sig: '3333', chart: 'uhp', print: 'scrolls', motion: 'slider' }), 'k=3333&chart=uhp&print=scrolls');
  // Play does not start while the scissors are on, and ∗2222 opens with them on
  for (const m of ['play', 'play1', 'play16']) assert.equal(hashOf({ sig: '*2222', chart: 'riemann', print: 'scrolls', motion: m }), 'k=*2222&chart=riemann&print=scrolls&dec=0');
  assert.equal(cellOf('star2222-riemann-scrolls-play1').hash, 'k=*2222&chart=riemann&print=scrolls&dec=0');
  assert.throws(() => cellOf('3333-disc-chain'), /no such cell/);
  assert.throws(() => cellOf('3333-disc-chain-wobble'), /no such motion in 3333-disc-chain-wobble: wobble/);
  assert.throws(() => cellOf('33*3-disc-chain-rest'), /no such cell/);
  // his views of the day
  assert.deepEqual(HIS_VIEWS.map((v) => v.id), ['333-plane-scrolls-drag', '3333-uhp-scrolls-dragfast', '3333-disc-clocks-zoom8', 'star2222-riemann-scrolls-play1', 'x-any-any-rest', '237-disc-pebbles-play16']);
  assert.ok(HIS_VIEWS.every((v) => v.his && cellOf(v.id).hash === v.hash));
});

/** What the page said of the six surfaces on Sun 13 Dec 2026 (the _plan.json of a record of build b4da6ea, on the M5). */
const PLAN = {
  prints: ['jets', 'chain', 'scrolls', 'drops', 'weave', 'pebbles', 'waves', 'clocks'],
  surfaces: [
    { role: 'hyperbolic', sig: '3333', chart: 'disc', charts: ['disc', 'uhp', 'klein'], offers: ['jets', 'chain', 'scrolls', 'drops', 'weave', 'pebbles', 'waves', 'clocks'], sliders: 2 },
    { role: 'wallpaper', sig: '632', chart: 'plane', charts: ['plane', 'proj', 'riemann'], offers: ['jets', 'chain', 'scrolls', 'drops', 'weave', 'pebbles', 'waves', 'clocks'], sliders: 0 },
    { role: 'sphere', sig: '*532', chart: 'globe', charts: ['globe', 'stereo', 'peirce', 'projdisc'], offers: ['jets', 'chain', 'scrolls', 'drops', 'weave', 'pebbles', 'waves', 'clocks'], sliders: 0 },
    { role: 'frieze', sig: '22i', chart: 'plane', charts: ['plane', 'ring'], offers: ['jets', 'chain', 'scrolls', 'drops', 'weave', 'pebbles', 'waves', 'clocks'], sliders: 0 },
    { role: 'rosette', sig: '5.', chart: 'plane', charts: ['plane', 'logpolar', 'riemann'], offers: ['jets', 'scrolls', 'drops', 'waves', 'clocks'], sliders: 0 },
    { role: 'cusp', sig: '23i', chart: 'disc', charts: ['disc', 'uhp', 'klein'], offers: ['jets', 'chain', 'scrolls', 'drops', 'weave', 'pebbles', 'waves', 'clocks'], sliders: 0 },
  ],
};

test('the sample: every listed print on three kinds of surface, each motion on each kind that has it, both charts, and his views', () => {
  assert.deepEqual(SURFACES.map((s) => s.role), PLAN.surfaces.map((s) => s.role));
  const cells = sampleOf(PLAN), by = (f) => cells.filter(f);
  assert.ok(cells.length >= 30 && cells.length <= 40, `${cells.length} cells`);
  assert.equal(new Set(cells.map((c) => c.id)).size, cells.length);
  for (const c of cells) assert.deepEqual({ ...cellOf(c.id), ...(c.his ? { his: true } : null) }, c);
  for (const v of HIS_VIEWS) assert.ok(cells.some((c) => c.id === v.id && c.his), v.id);
  // (three cells the rotation leaves out, each of which saw a spoiled page the rest of the sample did not, in the review
  // of Sun 13 Dec 2026: s02 and s01 by the fluid dragged in the disc, s18 by the Voronoi's slider, s08 by the rosette's fluid)
  const seen = ['3333-disc-jets-drag', '3333-disc-chain-slider', '5dot-plane-jets-rest'];
  for (const id of seen) assert.ok(cells.some((c) => c.id === id && !c.his), id);
  const main = by((c) => !c.his && !seen.includes(c.id) && ['3333', '632', '*532'].includes(c.sig));
  assert.equal(main.length, 24);
  for (const print of PLAN.prints) {
    const mine = main.filter((c) => c.print === print);
    assert.deepEqual(mine.map((c) => c.sig), ['3333', '632', '*532'], print);
    assert.equal(new Set(mine.map((c) => c.motion)).size, 3, `${print} meets three motions: ${mine.map((c) => c.motion)}`);
  }
  for (const s of PLAN.surfaces.slice(0, 3)) {
    const mine = main.filter((c) => c.sig === s.sig), next = s.charts[1];
    assert.deepEqual([...new Set(mine.map((c) => c.chart))].sort(), [s.chart, next].sort(), `${s.sig} in both charts`);
    for (const m of SAMPLE_MOTIONS) assert.equal(mine.some((c) => c.motion === m), m !== 'slider' || s.sliders > 0, `${m} on ${s.sig}`);
  }
  // the zoom through a change of painter: Voronoi on the hyperbolic surface, in the disc
  assert.ok(cells.some((c) => c.id === '3333-disc-chain-zoom'));
  // as the tool listed them on the M5 that day
  assert.deepEqual(cells.filter((c) => !c.his).map((c) => c.id).join(' '), [
    '3333-uhp-jets-play 632-plane-jets-rest star532-stereo-jets-zoom 3333-disc-chain-zoom 632-proj-chain-drag star532-globe-chain-rest',
    '3333-uhp-scrolls-slider 632-plane-scrolls-play star532-stereo-scrolls-drag 3333-disc-drops-rest 632-proj-drops-zoom star532-globe-drops-play',
    '3333-uhp-weave-drag 632-plane-weave-rest star532-stereo-weave-zoom 3333-disc-pebbles-play 632-proj-pebbles-drag star532-globe-pebbles-rest',
    '3333-uhp-waves-zoom 632-plane-waves-play star532-stereo-waves-drag 3333-disc-clocks-slider 632-proj-clocks-zoom star532-globe-clocks-play',
    '22i-plane-scrolls-drag 22i-ring-jets-play 5dot-plane-scrolls-zoom 5dot-logpolar-waves-rest 5dot-plane-jets-rest 23i-uhp-chain-drag 23i-disc-pebbles-zoom',
    '3333-disc-jets-drag 3333-disc-chain-slider',
  ].join(' '));
  // two cells each on the frieze, the rosette and the cusp, in prints they offer (and the rosette's fluid at rest)
  for (const s of PLAN.surfaces.slice(3)) {
    const mine = by((c) => c.sig === s.sig && !c.his && !seen.includes(c.id));
    assert.equal(mine.length, 2, s.sig);
    assert.ok(mine.every((c) => s.offers.includes(c.print) && s.charts.includes(c.chart)), s.sig);
    assert.equal(new Set(mine.map((c) => c.print)).size, 2); assert.equal(new Set(mine.map((c) => c.chart)).size, 2);
  }
  // a print the page no longer lists is in no cell; one it lists anew is in three
  const fewer = sampleOf({ ...PLAN, prints: PLAN.prints.filter((p) => p !== 'weave') });
  assert.ok(!fewer.some((c) => c.print === 'weave'));
  const more = sampleOf({ prints: [...PLAN.prints, 'moire'], surfaces: PLAN.surfaces.map((s) => ({ ...s, offers: [...s.offers, 'moire'] })) });
  assert.equal(more.filter((c) => c.print === 'moire' && !c.his).length >= 3, true);
  // a surface that offers no slider gets another motion, never a slider
  const none = sampleOf({ ...PLAN, surfaces: PLAN.surfaces.map((s) => ({ ...s, sliders: 0 })) });
  assert.ok(!none.some((c) => c.motion === 'slider')); assert.equal(none.filter((c) => !c.his && c.sig === '3333').length, 9);
  // a print the sphere does not offer is played on the other two alone
  const shy = sampleOf({ ...PLAN, surfaces: PLAN.surfaces.map((s) => (s.sig === '*532' ? { ...s, offers: s.offers.filter((p) => p !== 'weave') } : s)) });
  assert.deepEqual(shy.filter((c) => c.print === 'weave' && !c.his).map((c) => c.sig), ['3333', '632']);
  // a print the rosette does not offer is not played there
  assert.ok(!cells.some((c) => c.sig === '5.' && !PLAN.surfaces[4].offers.includes(c.print)));
});

test('the full set: every print a surface offers, in two charts, under every motion it has', () => {
  const cells = fullOf(PLAN);
  assert.equal(new Set(cells.map((c) => c.id)).size, cells.length);
  // 3333: 8 prints, 2 charts, 5 motions; 632, ∗532, 22i, 23i: 8, 2, 4; the rosette: 5, 2, 4; and his six
  assert.equal(cells.length, 80 + 4 * 64 + 40 + 6);
  assert.ok(sampleOf(PLAN).every((c) => c.his || cells.some((d) => d.id === c.id)), 'the sample is part of it');
});

test('a class is a screen of the table and a card\'s name, and the page\'s own rule puts it in the class asked for', () => {
  assert.deepEqual(Object.keys(CLASSES), ['desktop', 'tablet', 'phone', 'phone-low', 'phone-mid']);
  for (const [name, c] of Object.entries(CLASSES)) {
    const device = DEVICES.find((d) => d.id === c.device);
    assert.ok(device, `${name}: ${c.device} is in tools/lib/devices.mjs`);
    const p = classifyGpu(c.card, flagsOf(device));
    assert.equal(p.gpuClass, c.gpu, name);
    // the levels the class's governor may take are the page's own rule's (the tool holds the page to them)
    assert.deepEqual([p.floorTier, p.maxTier], c.levels, `${name}'s levels`);
    assert.equal(classOf(device), /^phone-/.test(name) ? 'phone' : name, `${c.device} is a ${name}'s screen`);
  }
  assert.deepEqual(Object.values(CLASSES).map((c) => c.gpu), ['desktop_high', 'tablet_high', 'mobile_mid', 'mobile_low', 'mobile_mid']);
  // his Pixel 9 as it reports itself (the review's C1): a mobile_mid that is no PowerVR D, so it starts at level 0 where
  // the Pixel 10 starts at 1, on the Pixel 9's own screen; its card's name is not a Pixel 6's (Mali-G7[0-7] ends there)
  const p9 = classifyGpu(CLASSES['phone-mid'].card, flagsOf(DEVICES.find((d) => d.id === 'pixel-9')));
  assert.deepEqual([p9.gpuClass, p9.startTier, p9.floorTier, p9.maxTier, p9.locked], ['mobile_mid', 0, 0, 2, false]);
  assert.equal(classifyGpu(CLASSES.phone.card, flagsOf(DEVICES.find((d) => d.id === 'pixel-10'))).startTier, 1);
  assert.equal(CLASSES['phone-mid'].device, CLASSES['phone-low'].device);
  // the screen is part of it: the iPad's card on a phone's screen is no tablet, and no card makes the laptop a phone
  assert.notEqual(classifyGpu(CLASSES.tablet.card, flagsOf(DEVICES.find((d) => d.id === 'pixel-10'))).gpuClass, 'tablet_high');
  assert.equal(classifyGpu(CLASSES['phone-low'].card, flagsOf(DEVICES.find((d) => d.id === 'laptop'))).gpuClass, 'desktop_high');
  assert.deepEqual(flagsOf(DEVICES.find((d) => d.id === 'ipad-frame')), { isPhone: false, isTouch: true, highResTablet: true });
  // a touch screen that is neither large nor fine is no high tablet, whatever its card says
  for (const small of [{ viewport: { width: 700, height: 1000 }, dpr: 2, touch: true }, { viewport: { width: 900, height: 1200 }, dpr: 1, touch: true }]) {
    assert.deepEqual(flagsOf(small), { isPhone: false, isTouch: true, highResTablet: false });
    assert.equal(classifyGpu(CLASSES.tablet.card, flagsOf(small)).gpuClass, 'mobile_mid');
  }
});

test('a played cell is judged: the class the page and its fluid took against the one asked for, a late worker, the window, the print', () => {
  const env = (klass) => { const c = CLASSES[klass]; return { klass, gpu: c.gpu, levels: c.levels, device: DEVICES.find((d) => d.id === c.device) }; };
  const cell = cellOf('3333-uhp-jets-drag'), up = (e) => ({ vw: e.device.viewport.width, vh: e.device.viewport.height }), frames = (f) => [{ f: {} }, { f }];
  for (const klass of Object.keys(CLASSES)) {
    const e = env(klass), view = { gpuClass: e.gpu, floor: e.levels[0], most: e.levels[1], print: 'jets', chart: 'uhp', said: [] };
    assert.deepEqual(judgeCell({ cell, env: e, view, up: up(e), played: frames({ fluidClass: e.gpu }) }), { problems: [], notes: [] }, klass);
    // the page, or its fluid's engine, took another class than the one asked for: the cell proves nothing
    const other = Object.values(CLASSES).find((c) => c.gpu !== e.gpu).gpu;
    assert.deepEqual(judgeCell({ cell, env: e, view: { ...view, gpuClass: other }, up: up(e), played: frames({}) }).problems, [`the page says its class is ${other}, not ${e.gpu} (--class ${klass})`]);
    assert.deepEqual(judgeCell({ cell, env: e, view, up: up(e), played: frames({ fluidClass: other }) }).problems, [`the fluid's engine says its class is ${other}, not ${e.gpu} (--class ${klass})`]);
  }
  // the two mobile_mid phones say one class's name: the levels tell them apart (the Pixel 9 asked, the Pixel 10's taken)
  const mid = env('phone-mid'), ten = { gpuClass: 'mobile_mid', floor: 1, most: 2, print: 'jets', chart: 'uhp', said: [] };
  assert.deepEqual(judgeCell({ cell, env: mid, view: ten, up: up(mid), played: frames({ fluidClass: 'mobile_mid' }) }).problems, ['the page\'s governor takes levels 1 to 2, not 0 to 2 (--class phone-mid)']);
  assert.deepEqual(judgeCell({ cell, env: env('phone'), view: ten, up: up(env('phone')), played: frames({}) }).problems, []);
  // (a page whose governor does not say its levels is held to its class alone)
  assert.deepEqual(judgeCell({ cell, env: mid, view: { ...ten, floor: undefined, most: undefined }, up: up(mid), played: frames({}) }).problems, []);
  // both ends of the levels, in every class: the highest one more, and another lowest (the second review of Sun 13 Dec
  // 2026, R1: s13, a tablet's highest level 1 made 2, is seen by the highest level where the lowest is 0; a check of the
  // lowest alone, or one skipped where the lowest is 0, as on the desk, the iPad and the Pixel 9, passed every case here)
  for (const klass of Object.keys(CLASSES)) {
    const e = env(klass), [floor, most] = e.levels, ok = { gpuClass: e.gpu, floor, most, print: 'jets', chart: 'uhp', said: [] };
    const takes = (v) => [`the page's governor takes levels ${v.floor} to ${v.most}, not ${floor} to ${most} (--class ${klass})`];
    const higher = { ...ok, most: most + 1 };
    const lower = { ...ok, ...(floor < most ? { floor: floor + 1 } : floor > 0 ? { floor: floor - 1 } : { floor: floor + 1, most: most + 1 }) };
    assert.deepEqual(judgeCell({ cell, env: e, view: higher, up: up(e), played: frames({}) }).problems, takes(higher), `${klass}: its highest level one more`);
    assert.deepEqual(judgeCell({ cell, env: e, view: lower, up: up(e), played: frames({}) }).problems, takes(lower), `${klass}: another lowest level`);
    // and the highest one less, where the class has two levels (the lane's review, S2: a check of the highest level
    // upward alone, `most > levels[1]`, passed every case above; s13 the other way, a tablet held to level 0)
    if (floor < most) {
      const fewer = { ...ok, most: most - 1 };
      assert.deepEqual(judgeCell({ cell, env: e, view: fewer, up: up(e), played: frames({}) }).problems, takes(fewer), `${klass}: its highest level one less`);
    }
  }
  assert.deepEqual(Object.keys(CLASSES).filter((k) => CLASSES[k].levels[0] < CLASSES[k].levels[1]), ['tablet', 'phone', 'phone-mid'], 'the classes of two levels, whose highest is held both ways');
  assert.deepEqual(judgeCell({ cell, env: env('tablet'), view: { gpuClass: 'tablet_high', floor: 0, most: 2, print: 'jets', chart: 'uhp', said: [] }, up: up(env('tablet')), played: frames({}) }).problems,
    ['the page\'s governor takes levels 0 to 2, not 0 to 1 (--class tablet)'], 's13: the tablet\'s highest level 1 made 2');
  const e = env('desktop'), view = { gpuClass: 'desktop_high', floor: 0, most: 0, print: 'jets', chart: 'uhp', said: ['Play did not start here'] };
  assert.deepEqual(judgeCell({ cell, env: e, view: { ...view, late: 2 }, up: up(e), played: frames({}) }).problems, ['a worker gave no answer within 5 s, 2 times: its answer may land in another frame on another run']);
  assert.deepEqual(judgeCell({ cell, env: e, view, up: up(e), played: [] }).problems, ['no frame was kept']);
  assert.deepEqual(judgeCell({ cell, env: e, view: { ...view, noFrame: 1, print: 'chain', chart: 'disc' }, up: { vw: 800, vh: 600 }, played: frames({}) }),
    { problems: [], notes: ['Play did not start here', 'the browser gave no frame of its own within 250 ms, 1 time', 'the window was 800×600', 'shows chain: jets is not offered here', 'shows the chart disc, not uhp'] });
});

/** A played cell, as the page gives it: `n` frames of one pane (two with `surface`), the light a ramp that `mark` may change. */
function played(n, { mark = null, facts = () => ({ painter: 'domain-gl', tier: 0 }), surface = false, w = 96, h = 64 } = {}) {
  return Array.from({ length: n }, (_, i) => {
    const pane = (id) => {
      const d = picture(w, h, (x, y) => { const v = (3 * x + 2 * y + 5 * i) % 200; return [v, v, 255 - v]; });
      if (mark) mark(d, i, id, w, h);
      return { id, w, h, hash: EYE.hash(d), grid: EYE.grid(d, w, h, GRID.w, GRID.h, Q) };
    };
    return { ph: i < 4 ? 'rest' : i < n - 3 ? 'drag' : 'coast', ms: 1.234 + i, panes: [pane('pattern'), ...(surface ? [pane('surface')] : [])], f: facts(i) };
  });
}
const CELL = cellOf('3333-disc-chain-drag'), META = { build: 'abc1234', device: 'laptop', class: 'desktop' };
const rec = (o = {}, cell = CELL) => JSON.parse(JSON.stringify(recordOf({ cell, meta: META, played: played(o.n || 12, o), ...o.rest })));
/** One pixel of a frame set to white: the least a frame can differ by. */
const speck = (frame, x = 10, y = 10, pane = 'pattern') => (d, i, id, w) => { if (i === frame && id === pane) d.set([255, 255, 255, 255], 4 * (y * w + x)); };

test('a record keeps every frame, and reads back as it was written', () => {
  const p = played(12, { surface: true }), r = JSON.parse(JSON.stringify(recordOf({ cell: CELL, meta: META, played: p, notes: ['a note'], took: 3.2 })));
  assert.equal(r.golden, 1); assert.equal(r.id, '3333-disc-chain-drag'); assert.equal(r.frames, 12);
  assert.deepEqual(r.phases, [['rest', 4], ['drag', 5], ['coast', 3]]);
  assert.deepEqual(r.panes, { table: [[['pattern', 96, 64], ['surface', 96, 64]]], of: [[0, 12]] });
  assert.deepEqual(r.facts, { table: [{ painter: 'domain-gl', tier: 0 }], of: [[0, 12]] });
  assert.deepEqual(r.painters, ['domain-gl']);
  assert.equal(r.ms[0], 1.2);
  const o = openRecord(r);
  assert.equal(o.frames.length, 12);
  o.frames.forEach((f, i) => {
    assert.equal(f.ph, p[i].ph); assert.deepEqual(f.f, p[i].f); assert.equal(f.pixels, p[i].panes.map((a) => a.hash).join('.'));
    f.panes.forEach((a, j) => { assert.deepEqual([a.id, a.w, a.h], ['pattern surface'.split(' ')[j], 96, 64]); assert.deepEqual(a.grid, p[i].panes[j].grid); });
  });
  // the painters a cell met, in the order it met them
  assert.deepEqual(recordOf({ cell: CELL, meta: META, played: played(9, { facts: (i) => ({ painter: i < 3 ? 'domain-gl' : i < 6 ? 'chain-gl' : 'domain-gl' }) }) }).painters, ['domain-gl', 'chain-gl', 'domain-gl']);
  assert.throws(() => openRecord({ golden: 0, id: 'x' }), /not a golden frames record/);
  assert.throws(() => openRecord({ ...r, frames: 11, pixels: r.pixels.slice(0, 11) }), /light is \d+ numbers long/);
});

test('the compare: the same record is the same, and one pixel of one frame is found, with its frame, its pane and its cell', () => {
  const same = compareCell(openRecord(rec()), openRecord(rec()));
  assert.deepEqual([same.bad, same.frames, same.differ, same.any, same.pixels, same.max, same.first, same.facts], [false, 12, 0, 0, 0, 0, -1, 0]);
  const one = compareCell(openRecord(rec()), openRecord(rec({ mark: speck(7, 50, 40) })));
  assert.deepEqual([one.bad, one.differ, one.any, one.pixels, one.first, one.firstPhase], [true, 1, 1, 1, 7, 'drag']);
  // (96 by 64 pixels on 48 by 32 cells: a cell is 2 by 2 pixels, and the pixel (50, 40) is in cell (25, 20))
  assert.deepEqual(one.maxAt, { frame: 7, pane: 'pattern', cell: [25, 20] });
  assert.ok(one.max > 5, `one white pixel of four: ${one.max}`);
  // in the second pane
  const two = compareCell(openRecord(rec({ surface: true })), openRecord(rec({ surface: true, mark: speck(2, 3, 3, 'surface') })));
  assert.deepEqual([two.bad, two.differ, two.first, two.maxAt.pane, two.maxAt.cell], [true, 1, 2, 'surface', [1, 1]]);
});

test('the tolerance: a frame differs when a cell is more than that far apart, and the pixels tell of less', () => {
  // one level of one pixel in a cell of four: seen by the pixels' number; by the light only if it reaches a hundredth
  const faint = (d, i, id, w) => { if (i === 5) d[4 * (10 * w + 10)] += 1; };
  const a = openRecord(rec()), b = openRecord(rec({ mark: faint }));
  const strict = compareCell(a, b), far = strict.max;
  assert.equal(strict.pixels, 1);
  assert.ok(far > 0 && far < 0.5, `one level of one pixel: ${far}`);
  assert.deepEqual([strict.bad, strict.differ, strict.any, strict.first], [true, 1, 1, 5]);
  assert.equal(DEFAULT_TOL, 0);
  // exactly at the tolerance is within it; a hair under it is not
  const at = compareCell(a, b, { tol: far });
  assert.deepEqual([at.bad, at.differ, at.any, at.pixels, at.first], [false, 0, 1, 1, -1]);
  assert.equal(at.max, far);
  const under = compareCell(a, b, { tol: far - 0.005 });
  assert.deepEqual([under.bad, under.differ, under.first], [true, 1, 5]);
  // a tolerance forgives the faint frame and still finds the white pixel two frames on
  const both = openRecord(rec({ mark: (d, i, id, w, h) => { faint(d, i, id, w); speck(7)(d, i, id, w, h); } }));
  const mixed = compareCell(a, both, { tol: 1 });
  assert.deepEqual([mixed.bad, mixed.differ, mixed.any, mixed.pixels, mixed.first], [true, 1, 2, 2, 7]);
});

test('the facts: another painter in a picture that is the same is found, unless the light alone is judged', () => {
  const a = openRecord(rec()), b = openRecord(rec({ facts: (i) => ({ painter: i >= 9 ? 'chain-gl' : 'domain-gl', tier: 0 }) }));
  const row = compareCell(a, b);
  assert.deepEqual([row.bad, row.differ, row.pixels, row.facts], [true, 0, 0, 3]);
  assert.deepEqual(row.firstFact, { frame: 9, key: 'painter', was: 'domain-gl', is: 'chain-gl' });
  assert.equal(compareCell(a, b, { facts: false }).bad, false);
  assert.equal(compareCell(a, b, { facts: false }).facts, 3);
  // a fact that only one build tells is not compared, and is named
  const more = compareCell(a, openRecord(rec({ facts: () => ({ painter: 'domain-gl', tier: 0, exposure: 'box' }) })));
  assert.deepEqual([more.bad, more.facts, more.factsNot], [false, 0, ['exposure (after only)']]);
  const less = compareCell(openRecord(rec({ facts: () => ({ painter: 'domain-gl', tier: 0, exposure: 'box' }) })), a);
  assert.deepEqual([less.bad, less.facts, less.factsNot], [false, 0, ['exposure (before only)']]);
  // a fact that comes and goes within a record is compared where it is: there in one frame, not in the other
  const gone = compareCell(openRecord(rec({ facts: (i) => (i === 4 ? { painter: 'domain-gl', tier: 0, shutter: '8x2' } : { painter: 'domain-gl', tier: 0, shutter: 0 }) })), openRecord(rec({ facts: (i) => (i === 4 ? { painter: 'domain-gl', tier: 0 } : { painter: 'domain-gl', tier: 0, shutter: 0 }) })));
  assert.deepEqual([gone.facts, gone.firstFact], [1, { frame: 4, key: 'shutter', was: '8x2', is: 'nothing' }]);
});

test('records that cannot be laid on each other are not the same: another count of frames, another pane, a cell in one only', () => {
  const short = compareCell(openRecord(rec()), openRecord(rec({ n: 10 })));
  assert.deepEqual([short.bad, short.frames, short.framesA, short.framesB], [true, 10, 12, 10]);
  assert.match(short.notes.join(' '), /12 frames before, 10 after/);
  const wider = compareCell(openRecord(rec()), openRecord(rec({ w: 98 })));
  assert.deepEqual([wider.bad, wider.differ, wider.panes, wider.max, wider.first], [true, 12, 12, Infinity, 0]);
  assert.match(wider.notes.join(' '), /pattern 96×64, then pattern 98×64/);
  // (a pane of another height alone: its grid has as many cells, and is not laid on the other)
  const taller = compareCell(openRecord(rec()), openRecord(rec({ h: 66 })));
  assert.deepEqual([taller.bad, taller.panes, taller.max], [true, 12, Infinity]);
  assert.match(taller.notes.join(' '), /pattern 96×64, then pattern 96×66/);
  const pane = compareCell(openRecord(rec()), openRecord(rec({ surface: true })));
  assert.deepEqual([pane.bad, pane.panes], [true, 12]);
  // by their names: a cell in one record only
  const other = cellOf('632-plane-jets-rest'), A = new Map([[CELL.id, rec()], [other.id, rec({}, other)]]), B = new Map([[CELL.id, rec()]]);
  const rows = compareRecords(A, B);
  assert.deepEqual(rows.map((r) => [r.id, r.bad, r.only || '']), [[CELL.id, false, ''], [other.id, true, 'before']]);
  assert.deepEqual(compareRecords(B, A).map((r) => [r.id, r.only || '']), [[CELL.id, ''], [other.id, 'after']]);
  // a cell both records asked for and neither has (their own lists): named, with why, and not the same
  const asked = { before: new Map([[other.id, 'the page did not come up']]), after: new Map([[other.id, '']]) };
  const none = compareRecords(B, B, { unplayed: asked });
  assert.deepEqual(none.map((r) => [r.id, r.bad, r.only || '']), [[CELL.id, false, ''], [other.id, true, 'neither']]);
  assert.deepEqual(none[1].notes, ['in neither record', 'asked in the record before and not played there: the page did not come up', 'asked in the record after and not played there']);
  assert.match(verdictOf(none).text, /; 1 cell was asked for and played in neither record\. NOT THE SAME: 632-plane-jets-rest$/);
  // one asked for after and not played, which the record before has: in one record only, and why
  assert.deepEqual(compareRecords(A, B, { unplayed: { after: new Map([[other.id, 'hung']]) } })[1].notes, ['only in the record before', 'asked in the record after and not played there: hung']);
  // and with what a command asked: a tolerance, the light alone
  const S = new Map([[CELL.id, rec({ mark: speck(7) })]]), P = new Map([[CELL.id, rec({ facts: () => ({ painter: 'chain-gl', tier: 0 }) })]]);
  assert.deepEqual([compareRecords(B, S)[0].bad, compareRecords(B, S, { tol: 150 })[0].bad], [true, false]);
  assert.deepEqual([compareRecords(B, P)[0].bad, compareRecords(B, P, { facts: false })[0].bad], [true, false]);
});

test('the table and the verdict say which cells differ, and nothing else is named', () => {
  const ids = ['3333-disc-chain-zoom', '632-plane-jets-rest', 'star532-globe-clocks-play'].map(cellOf);
  const A = new Map(ids.map((c) => [c.id, rec({}, c)])), B = new Map([[ids[0].id, rec({}, ids[0])], [ids[1].id, rec({ mark: speck(6) }, ids[1])], [ids[2].id, rec({}, ids[2])]]);
  const rows = compareRecords(A, B), v = verdictOf(rows), text = tableText(rows).split('\n');
  assert.equal(v.bad, 1);
  assert.match(v.text, /3 cells, 36 frames; 1 cell differs by more than 0 in CIELAB \(1 frame\); the pixels of 1 frame in 1 cell are not the same\. NOT THE SAME: 632-plane-jets-rest$/);
  assert.equal(text.length, 4);
  assert.match(text[0], /cell\s+frames\s+differ\s+max ΔE\s+first\s+pixels\s+facts/);
  assert.match(text[1], /^same\s+3333-disc-chain-zoom\s+12\s+0\s+0\.00\s+-\s+same\s+0$/);
  assert.match(text[2], /^DIFF\s+632-plane-jets-rest\s+12\s+1\s+\d+\.\d\d\s+f6 drag\s+1\s+0$/);
  assert.match(text[3], /^same\s+star532-globe-clocks-play\s+12\s+0\s+0\.00\s+-\s+same\s+0$/);
  const same = verdictOf(compareRecords(A, A));
  assert.equal(same.bad, 0);
  assert.match(same.text, /no frame differs by more than 0 in CIELAB; every frame has the same pixels\. The same\.$/);
  // with a tolerance the verdict names it; a fact that differs, and a cell in one record only, are told
  const F = new Map([[ids[0].id, rec({ facts: () => ({ painter: 'chain-gl', tier: 0 }) }, ids[0])]]);
  const f = verdictOf(compareRecords(A, F, { tol: 0.5 }), { tol: 0.5 });
  assert.match(f.text, /no frame differs by more than 0\.5 in CIELAB; every frame has the same pixels; 1 cell has other facts \(12 frames\); 2 cells are in one record only\. NOT THE SAME: /);
  assert.equal(f.bad, 3);
  assert.match(tableText(compareRecords(A, F)).split('\n')[1], /12: painter domain-gl → chain-gl at f0$/);
});

test('the plans of two pages: what one offers and the other does not is named, and the two are then not the same', () => {
  const copy = (p) => JSON.parse(JSON.stringify(p));
  assert.deepEqual(planDiff(PLAN, copy(PLAN)), []);
  // the prints the page lists: one gone, one come, another order
  const less = { ...copy(PLAN), prints: PLAN.prints.filter((p) => p !== 'weave') };
  assert.deepEqual(planDiff(PLAN, less), ['the prints the page lists: weave before only']);
  assert.deepEqual(planDiff(less, PLAN), ['the prints the page lists: weave after only']);
  assert.match(planDiff(PLAN, { ...copy(PLAN), prints: [...PLAN.prints].reverse() })[0], /^the prints the page lists: another order \(jets, chain, .*; then clocks, waves, /);
  // a surface: the chart it opens in, the charts it steps through, the prints its list shows, a cut's sliders and words
  const at = (f) => ({ ...copy(PLAN), surfaces: PLAN.surfaces.map((s) => (s.sig === '3333' ? f(copy(s)) : copy(s))) });
  assert.deepEqual(planDiff(PLAN, at((s) => ({ ...s, chart: 'uhp' }))), ['3333: opens with chart disc, then uhp']);
  assert.deepEqual(planDiff(PLAN, at((s) => ({ ...s, charts: ['disc', 'uhp'] }))), ['3333: the charts it steps through: klein before only']);
  assert.deepEqual(planDiff(PLAN, at((s) => ({ ...s, offers: s.offers.filter((p) => p !== 'clocks') }))), ['3333: the prints its list shows: clocks before only']);
  assert.deepEqual(planDiff(at((s) => ({ ...s, said: [] })), at((s) => ({ ...s, sliders: 0, said: ['no cut: the scissors are broken'] }))),
    ['3333: a cut of it gives 2 sliders, then 0', '3333: of its cut the page said nothing, then "no cut: the scissors are broken"']);
  // (a plan the tool made before it asked what a cut said has no words of it: they are not compared with a newer plan's)
  assert.deepEqual(planDiff(PLAN, at((s) => ({ ...s, said: ['no cut: the scissors are broken'] }))), []);
  assert.deepEqual(planDiff(PLAN, { ...copy(PLAN), surfaces: PLAN.surfaces.slice(1) }), ['3333: asked of the page before only']);
  // the cells of both plans: the first plan's, then what the other adds; the print the page after lacks is played
  const both = cellsOfPlans('sample', PLAN, less);
  assert.deepEqual(both.slice(0, sampleOf(PLAN).length).map((c) => c.id), sampleOf(PLAN).map((c) => c.id));
  assert.ok(sampleOf(less).every((c) => both.some((d) => d.id === c.id)));
  assert.equal(new Set(both.map((c) => c.id)).size, both.length);
  assert.ok(both.some((c) => c.print === 'weave') && both.length > sampleOf(PLAN).length);
  assert.deepEqual(cellsOfPlans('full', PLAN).map((c) => c.id), fullOf(PLAN).map((c) => c.id));
  assert.deepEqual(cellsOfPlans('sample', PLAN).map((c) => c.id), sampleOf(PLAN).map((c) => c.id));
  // the verdict: frames that are all the same do not make two pages that offer other things the same
  const A = new Map([[CELL.id, rec()]]), v = verdictOf(compareRecords(A, A), { plan: ['the prints the page lists: weave before only'] });
  assert.equal(v.bad, 1);
  assert.match(v.text, /every frame has the same pixels; the two pages do not offer the same \(the prints the page lists: weave before only\)\. NOT THE SAME: what the pages offer$/);
  assert.equal(verdictOf(compareRecords(A, A), { plan: [] }).bad, 0);
});

/** goldenPage in a page made of fakes: a surface of three charts, three prints listed and two shown, scissors that cut or throw. */
async function planOfFakes({ broken = false, sliders = 2 } = {}) {
  const charts = ['disc', 'uhp', 'klein'];
  let at = 0, cut = false;
  const window = {
    __golden: { own: {}, quiet: async () => {} },
    __step: { frame: async (act) => { if (act) act(); return 16.7; } },
    orbiflow: {
      state: () => ({ sig: '3333', kind: 'H', chart: charts[at], print: 'jets', listed: ['jets', 'chain', 'weave'] }),
      nextView: () => { at = (at + 1) % charts.length; }, setChart: (c) => { at = charts.indexOf(c); },
      choose: () => {}, cut: () => { if (broken) throw new TypeError('the scissors are broken'); cut = true; },
    },
  };
  const document = {
    querySelectorAll: (sel) => (sel === '.print-opt' ? [['jets', false], ['chain', false], ['weave', true]].map(([print, hidden]) => ({ hidden, dataset: { print } }))
      : /input\[type=range\]/.test(sel) && cut ? Array.from({ length: sliders }, () => ({ disabled: false })) : []),
  };
  new Function('window', 'document', pageScript())(window, document);
  return window.__golden.plan();
}

test('in the page, the plan: what a surface offers, and what was said of its cut', async () => {
  assert.deepEqual(await planOfFakes(), { sig: '3333', kind: 'H', chart: 'disc', print: 'jets', prints: ['jets', 'chain', 'weave'], charts: ['disc', 'uhp', 'klein'], offers: ['jets', 'chain'], sliders: 2, said: [] });
  // scissors that throw: no slider, and the page's words for it, so that the slider's cells are not silently another motion
  const broken = await planOfFakes({ broken: true });
  assert.deepEqual([broken.sliders, broken.said], [0, ['no cut: the scissors are broken']]);
  assert.deepEqual(planDiff({ prints: [], surfaces: [await planOfFakes()] }, { prints: [], surfaces: [broken] }), ['3333: a cut of it gives 2 sliders, then 0', '3333: of its cut the page said nothing, then "no cut: the scissors are broken"']);
});

/**
 * goldenPage in a page of fakes for its look, its facts, its hand and its view: a stage of 96 by 64 with canvases
 * (`layers`: [name, z-index, opacity, visibility]) on a ground, and the page's debug api. What it draws, the events it
 * sends and how often it waited are kept.
 */
function pageOfFakes({ touch = false, layers = [] } = {}) {
  const drawn = [], events = [], waited = { quiet: 0, real: 0, frames: 0 }, style = new Map();
  const box = () => ({ left: 0, top: 0, width: 96, height: 64, right: 96, bottom: 64 });
  const el = (props, cs = {}) => { const e = { nodeType: 1, getBoundingClientRect: box, ...props }; style.set(e, { visibility: 'visible', display: 'block', zIndex: 'auto', opacity: '1', backgroundColor: 'rgba(0, 0, 0, 0)', ...cs }); return e; };
  const root = el({ parentElement: null }, { backgroundColor: 'rgb(10, 20, 30)' });
  const stage = el({ parentElement: root, dataset: { pane: '0' } });
  const c2 = el({ parentElement: stage, width: 192, height: 128, dispatchEvent: (e) => events.push(e) });
  const canvases = layers.map(([name, z, opacity, visibility = 'visible']) => el({ name, parentElement: stage, width: 192, height: 128 }, { zIndex: String(z), opacity: String(opacity), visibility }));
  stage.querySelectorAll = () => canvases;
  const document = {
    getElementById: (id) => ({ stage2: stage, c2 }[id] || null),
    createElement: () => {
      const ctx = { globalAlpha: 1, fillStyle: '', fillRect() {}, drawImage(c) { drawn.push([c.name, ctx.globalAlpha]); }, getImageData: (x, y, w, h) => ({ data: new Uint8ClampedArray(4 * w * h) }) };
      return { width: 0, height: 0, getContext: () => ctx };
    },
  };
  const window = {
    innerWidth: 400, innerHeight: 300,
    __golden: { own: {}, asked: 3, late: 0, noFrame: 0, quiet: async () => { waited.quiet++; }, realFrame: async () => { waited.real++; } },
    __step: { gls: [], frame: async (act) => { waited.frames++; if (act) act(); return 16.667; } },
    orbiflow: {
      state: () => ({ sig: '3333', kind: 'H', chart: 'disc', print: 'jets' }),
      perf: { tier: () => ({ tier: 1, gpuClass: 'mobile_mid', floorTier: 0, maxTier: 2 }) },
      disc: { renderPath: () => 'domain-gl', lodState: () => ({ source: 'gpu', ppt: 2 }) },
      motion: { get: () => ({ draws: 5, blurredDraws: 1 }), blurInfo: () => null },
    },
  };
  class PointerEvent { constructor(type, init) { Object.assign(this, init, { type }); } }
  new Function('window', 'document', 'getComputedStyle', 'PointerEvent', pageScript({ touch }))(window, document, (e) => style.get(e), PointerEvent);
  return { G: window.__golden, window, drawn, events, waited };
}

test('in the page, the look, the facts, the hand and the view: what each frame keeps, and what the tool holds the page to', async () => {
  // the look: the canvases laid as the page stacks them, by z-index and then in order, each at its own strength; a
  // hidden canvas and one of no strength are not laid
  const p = pageOfFakes({ layers: [['front', 2, 1], ['back', 0, 1], ['faded', 1, 0.5], ['hidden', 3, 1, 'hidden'], ['gone', 4, 0]] });
  const look = p.G.look();
  assert.deepEqual(p.drawn, [['back', 1], ['faded', 0.5], ['front', 1]]);
  assert.deepEqual(look.map((a) => [a.id, a.w, a.h]), [['pattern', 96, 64]]);
  assert.equal(gridOfText(look[0].grid).length, 3 * GRID.w * GRID.h);
  // the facts: what the page says of the frame, its level among them
  assert.deepEqual(p.G.facts(), { painter: 'domain-gl', detail: 'gpu', ppt: 2, tier: 1, class: 'mobile_mid' });
  // a frame: the hand's act, the clock, the browser's own frame and the workers' answers, then the facts and the look
  const steps = [{ ph: 'rest', rec: true }, { ph: 'drag', rec: true, a: ['down', 0.5, 0.25] }, { ph: 'drag', rec: false, a: ['move', 0.75, 0.25] }];
  const out = await p.G.play(steps);
  assert.deepEqual(p.waited, { quiet: 3, real: 3, frames: 3 });
  assert.deepEqual(out.map((f) => [f.ph, f.ms, f.panes.length, f.f.tier, f.f.drew]), [['rest', 16.667, 1, 1, 0], ['drag', 16.667, 1, 1, 0]]);
  // the hand: a mouse at a desk, a finger in a touch class, where the pane says
  assert.deepEqual(p.events.map((e) => [e.type, e.pointerType, e.clientX, e.clientY, e.buttons]), [['pointerdown', 'mouse', 48, 16, 1], ['pointermove', 'mouse', 72, 16, 1]]);
  const f = pageOfFakes({ touch: true });
  await f.G.play([{ ph: 'drag', rec: false, a: ['down', 0.5, 0.5] }]);
  assert.deepEqual(f.events.map((e) => [e.type, e.pointerType, e.pointerId]), [['pointerdown', 'touch', 7]]);
  // the view: the class and the levels the page's governor says, which the tool holds to the class asked for
  const v = p.G.view();
  assert.deepEqual([v.gpuClass, v.tier, v.floor, v.most, v.workers], ['mobile_mid', 1, 0, 2, 3]);
  p.window.orbiflow.perf.tier = () => { throw new Error('no governor'); };
  assert.deepEqual((({ gpuClass, floor, most }) => [gpuClass, floor, most])(p.G.view()), ['', undefined, undefined]);
});

test('the stills kept of a cell: the first frame and the last, and the rest evenly between', () => {
  assert.deepEqual(keptFrames(76, 0), []);
  assert.deepEqual(keptFrames(76, 1), [75]);
  assert.deepEqual(keptFrames(76, 2), [0, 75]);
  assert.deepEqual(keptFrames(76, 4), [0, 25, 50, 75]);
  assert.deepEqual(keptFrames(3, 10), [0, 1, 2]);
});

test('what goes into the page is text that stands by itself', () => {
  // the eye made from its own text gives the numbers the eye here gives: the page runs these very lines
  const again = new Function(`return (${makeEye})()`)(), d = picture(60, 40, (x, y) => [x * 4, y * 6, (x + y) % 256]);
  assert.deepEqual(again.grid(d, 60, 40, 7, 5, Q), EYE.grid(d, 60, 40, 7, 5, Q));
  assert.equal(again.hash(d), EYE.hash(d));
  // the two scripts parse as they are sent, and name nothing of this file
  const script = pageScript({ touch: true });
  assert.doesNotThrow(() => new Function(script));
  // and run, with nothing of this file in reach, it leaves the look and the hand on the page's own name
  const page = { __golden: {} };
  new Function('window', 'document', script)(page, null);
  assert.deepEqual(Object.keys(page.__golden).sort(), ['begin', 'facts', 'look', 'plan', 'play', 'view']);
  assert.match(script, /"gw":48,"gh":32,"q":100,"touch":true\}/);
  assert.deepEqual([...OWNED], ['time', 'card', 'workers', 'frame']);
  for (const what of OWNED) assert.match(String(goldenOwn), new RegExp(`own\\.${what}\\b`), `${what} can be left to the machine`);
  assert.doesNotThrow(() => new Function(`(${goldenOwn})({})`));
  for (const fn of [makeEye, goldenOwn, goldenPage]) for (const name of ['GRID', 'EYE', 'zlib', 'SETTLE', 'MOTIONS', 'Buffer']) assert.ok(!new RegExp(`\\b${name}\\b`).test(String(fn)), `${fn.name} names ${name}, which the page has not`);
});

/** goldenOwn run in a page made of fakes: what it does to the card, to the times, to a worker, to the browser's frame. */
function ownedPage({ card = 'the class\'s card', vendor = '', not = [] } = {}) {
  class GL {
    getParameter(p) { return p === 0x9246 ? 'the machine\'s card' : p === 0x9245 ? 'its maker' : `parameter ${p}`; }
    getExtension(name) { return name === 'WEBGL_debug_renderer_info' ? { UNMASKED_RENDERER_WEBGL: 0x9246 } : { name }; }
    clientWaitSync() { return 0x911b; }
    getSyncParameter(sync, p) { return p === 0x9114 ? 0x9118 : `of the sync ${p}`; }
  }
  class Work {
    constructor(url) { this.url = url; this.heard = {}; this.sent = []; this.ended = false; }
    addEventListener(type, f) { (this.heard[type] ||= []).push(f); }
    postMessage(m) { if (m === 'cannot be sent') throw new Error('DataCloneError'); this.sent.push(m); }
    terminate() { this.ended = true; }
    says(type) { for (const f of this.heard[type] || []) f({}); }
  }
  class Ev {}
  class Timeline {}
  const t = { page: 0, machine: 1000 }, due = [];
  const window = {
    frames: [], timers: [], asked: [],
    requestAnimationFrame(f) { window.frames.push(f); }, setTimeout(f, ms) { window.timers.push([f, ms]); },
    WebGL2RenderingContext: GL, Worker: Work, AnimationTimeline: Timeline,
    fetch: async (u) => { window.asked.push(String(u)); return 'the answer'; },
    // (the stepped clock's two names that goldenOwn uses: the machine's time, and one task later)
    __step: { real: () => t.machine, tick: async () => { t.machine += 1; const f = due.shift(); if (f) f(); } },
  };
  class Nav {}
  new Function('window', 'Navigator', 'Event', 'AnimationTimeline', 'performance', 'Response', `return (${goldenOwn})`)(window, Nav, Ev, Timeline, { now: () => t.page }, class { constructor(body) { this.body = body; } })({ card, vendor, not });
  return { window, G: window.__golden, GL, Work, Ev, Timeline, Nav, t, due };
}

test('in the page, the card: it says the class\'s name, answers at once, and has no program ready later', () => {
  const { G, GL } = ownedPage({ vendor: 'the maker' }), gl = new GL();
  assert.equal(gl.getParameter(0x9246), 'the class\'s card');
  assert.equal(gl.getParameter(0x9245), 'the maker');
  assert.equal(gl.getParameter(0x0d33), 'parameter 3379');
  assert.equal(G.cardOwn(gl), 'the machine\'s card');
  assert.equal(gl.getExtension('KHR_parallel_shader_compile'), null);
  assert.equal(gl.getExtension('EXT_disjoint_timer_query_webgl2'), null);
  assert.deepEqual(gl.getExtension('EXT_color_buffer_float'), { name: 'EXT_color_buffer_float' });
  assert.equal(gl.clientWaitSync(), 0x911a);                              // ALREADY_SIGNALED
  assert.equal(gl.getSyncParameter({}, 0x9114), 0x9119);                  // SYNC_STATUS: SIGNALED
  assert.equal(gl.getSyncParameter({}, 0x9112), 'of the sync 37138');     // (what else is asked of a sync is the card's own)
  assert.deepEqual(G.own, { time: true, card: true, workers: true, frame: true });
  // left to the machine: the card answers when it does; its name is the class's all the same
  const raw = ownedPage({ not: ['card'] }), own = new raw.GL();
  assert.deepEqual(own.getExtension('KHR_parallel_shader_compile'), { name: 'KHR_parallel_shader_compile' });
  assert.equal(own.clientWaitSync(), 0x911b); assert.equal(own.getSyncParameter({}, 0x9114), 0x9118);
  assert.equal(own.getParameter(0x9246), 'the class\'s card');
  // with no card named, the machine's
  assert.equal(new (ownedPage({ card: '' }).GL)().getParameter(0x9246), 'the machine\'s card');
});

test('in the page, the times: an event\'s and the document\'s timeline are the page\'s clock; and nothing is reported', async () => {
  const p = ownedPage();
  p.t.page = 216.667;
  assert.equal(new p.Ev().timeStamp, 216.667); assert.equal(new p.Timeline().currentTime, 216.667);
  p.t.page = 233.333;
  assert.equal(new p.Ev().timeStamp, 233.333);
  const raw = ownedPage({ not: ['time'] });
  assert.equal(new raw.Ev().timeStamp, undefined); assert.equal(new raw.Timeline().currentTime, undefined);
  // the collector is answered here; another address is asked as it was
  assert.equal((await p.window.fetch('https://fn-telemetry.mathornament.workers.dev/api/ingest')).body, '{}');
  assert.equal(await p.window.fetch('http://127.0.0.1:4000/index.html'), 'the answer');
  assert.deepEqual(p.window.asked, ['http://127.0.0.1:4000/index.html']);
  assert.equal(new p.Nav().sendBeacon('anything'), true);
});

test('in the page, a worker: every message sent is owed an answer, and the clock stands until none is owed', async () => {
  const p = ownedPage(), w = new p.window.Worker('blob:geometry');
  assert.ok(w instanceof p.Work && w instanceof p.window.Worker);
  assert.equal(w.url, 'blob:geometry');
  w.postMessage('a'); w.postMessage('b');
  assert.deepEqual([p.G.owes, p.G.asked, w.sent], [2, 2, ['a', 'b']]);
  w.says('message'); assert.equal(p.G.owes, 1);
  w.says('message'); w.says('message'); assert.equal(p.G.owes, 0);       // (one that was not asked for is owed nothing)
  assert.throws(() => w.postMessage('cannot be sent'), /DataCloneError/); assert.equal(p.G.owes, 0);
  // a second worker; one that dies and one that is ended owe nothing more
  const v = new p.window.Worker('blob:look');
  w.postMessage('c'); v.postMessage('d'); v.postMessage('e'); assert.equal(p.G.owes, 3);
  v.says('error'); assert.equal(p.G.owes, 1);
  w.terminate(); assert.deepEqual([p.G.owes, w.ended, p.G.asked], [0, true, 6]);   // (six messages in all, the one that could not be sent among them)
  // quiet: nothing owed, nothing waited for
  let at = p.t.machine; await p.G.quiet(); assert.equal(p.t.machine, at);
  // an answer three tasks on: it is waited for, and two tasks more for what it set going
  const u = new p.window.Worker('blob:geometry'); u.postMessage('f');
  p.due.push(null, null, () => u.says('message'));
  at = p.t.machine; await p.G.quiet();
  assert.deepEqual([p.G.owes, p.t.machine - at, p.G.late], [0, 5, 0]);
  // one that never answers is given up after five seconds of the machine's time, and counted
  u.postMessage('g'); at = p.t.machine; await p.G.quiet();
  assert.equal(p.G.late, 1); assert.ok(p.t.machine - at > 5000 && p.t.machine - at < 5010, `${p.t.machine - at} ms`);
  // left to the machine: a worker is the browser's own, and nothing is waited for
  const raw = ownedPage({ not: ['workers'] });
  assert.equal(raw.window.Worker, raw.Work);
  raw.G.owes = 3; at = raw.t.machine; await raw.G.quiet(); assert.equal(raw.t.machine, at);
});

test('in the page, the browser\'s own frame: asked for after each of the clock\'s, and not waited for for ever', async () => {
  const p = ownedPage();
  let done = false;
  const one = p.G.realFrame().then(() => { done = true; });
  assert.deepEqual([p.window.frames.length, p.window.timers.length, p.window.timers[0][1]], [1, 1, 250]);
  await Promise.resolve(); assert.equal(done, false);
  p.window.frames[0](123.4);                       // the browser's frame comes
  await one;
  assert.deepEqual([done, p.G.noFrame, p.t.machine], [true, 0, 1001]);   // (and one task after it, when what watches a size has run)
  p.window.timers[0][0]();                         // its guard, late: nothing more
  assert.equal(p.G.noFrame, 0);
  // a browser that gives no frame: the guard ends the wait, and it is counted
  const two = p.G.realFrame();
  p.window.timers[1][0](); await two;
  assert.equal(p.G.noFrame, 1);
  // left to the machine: no frame is asked for
  const raw = ownedPage({ not: ['frame'] });
  await raw.G.realFrame();
  assert.deepEqual([raw.window.frames.length, raw.window.timers.length], [0, 0]);
});

/** The command itself, where it needs no browser: folders of records made here, compared. */
const TOOL = fileURLToPath(new URL('../tools/golden-frames.mjs', import.meta.url));
function command(...args) {
  const env = { ...process.env };
  delete env.NODE_TEST_CONTEXT;                    // (under a test the tool leaves at once, as the other tools do)
  const r = spawnSync(process.execPath, [TOOL, ...args], { encoding: 'utf8', env, timeout: 60000 });
  return { code: r.status, out: r.stdout, err: r.stderr, last: r.stdout.trim().split('\n').pop() };
}

test('the command compares two folders: the table in the order the cells were asked for, and 0, 1 or 2 as it ends', (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'golden-frames-test-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const ids = ['star532-globe-clocks-play', '3333-disc-chain-zoom', '632-plane-jets-rest'].map(cellOf);
  const folder = (name, made, { listed = true, meta = {}, plan = null, also = [] } = {}) => {
    const d = path.join(dir, name);
    fs.mkdirSync(d);
    for (const r of made) fs.writeFileSync(path.join(d, `${r.id}.json`), JSON.stringify({ ...r, meta: { ...r.meta, ...meta } }));
    if (listed) fs.writeFileSync(path.join(d, '_record.json'), JSON.stringify({ golden: 1, cells: [...made.map((r) => ({ id: r.id, ok: !(r.problems && r.problems.length) })), ...also] }));
    if (plan) fs.writeFileSync(path.join(d, '_plan.json'), JSON.stringify(plan));
    fs.writeFileSync(path.join(d, 'something-else.json'), '{ "not": "a record" }');
    fs.writeFileSync(path.join(d, 'index.html'), '<!doctype html>');
    return d;
  };
  const whole = (o = {}) => ids.map((c) => rec(o[c.id] || {}, c));
  const A = folder('before', whole());

  // the same: 0, the cells in the order of the folder's own list (not of their names), what is no record left out
  const same = command('--compare', A, folder('same', whole()));
  assert.equal(same.code, 0, same.err);
  assert.deepEqual(same.out.split('\n').filter((l) => /^(same|DIFF)/.test(l)).map((l) => l.split(/\s+/)[1]), ids.map((c) => c.id));
  // (a record that does not say how its 2D canvases were drawn was made before the tool drew them in software)
  assert.match(same.out, /^before: .*before  \(build abc1234, desktop on laptop, 2D canvases by the card\)\nafter:  .*same  \(build abc1234, desktop on laptop, 2D canvases by the card\)\n/);
  assert.doesNotMatch(same.out, /NOT MADE ALIKE/);
  assert.match(same.last, /^3 cells, 36 frames; no frame differs by more than 0 in CIELAB; every frame has the same pixels\. The same\.$/);
  // with no list of its own a folder's cells come by their names
  const byName = command('--compare', A, folder('unlisted', whole(), { listed: false }));
  assert.deepEqual(byName.out.split('\n').filter((l) => /^same/.test(l)).map((l) => l.split(/\s+/)[1]), ids.map((c) => c.id).sort());

  // one pixel of one frame of one cell: 1, and that cell named; forgiven by a tolerance: 0
  const B = folder('speck', whole({ '632-plane-jets-rest': { mark: speck(6) } }));
  const one = command('--compare', A, B);
  assert.equal(one.code, 1);
  assert.match(one.out, /^DIFF\s+632-plane-jets-rest\s+12\s+1\s+\d+\.\d\d\s+f6 drag\s+1\s+0$/m);
  assert.match(one.last, /NOT THE SAME: 632-plane-jets-rest$/);
  assert.equal(command('--compare', A, B, '--tol', '150').code, 0);
  assert.equal(command('--compare', A, B, '--tol', '0.01').code, 1);

  // another painter in the same picture: 1; by the light alone: 0, and said
  const F = folder('painter', whole({ '3333-disc-chain-zoom': { facts: () => ({ painter: 'chain-gl', tier: 0 }) } }));
  assert.equal(command('--compare', A, F).code, 1);
  const light = command('--compare', A, F, '--no-facts');
  assert.equal(light.code, 0);
  assert.match(light.last, /1 cell has other facts \(12 frames\), not judged\. The same\.$/);

  // an error the page logs after and did not before: 1; one it logged before too: 0
  const E = folder('error', whole({ '3333-disc-chain-zoom': { rest: { errors: ['TypeError: no painter'] } } }));
  const err = command('--compare', A, E);
  assert.equal(err.code, 1);
  assert.match(err.out, /^DIFF\s+3333-disc-chain-zoom .*the page logged an error it had not: TypeError: no painter/m);
  assert.equal(command('--compare', E, folder('error-still', whole({ '3333-disc-chain-zoom': { rest: { errors: ['TypeError: no painter'] } } }))).code, 0);
  assert.equal(command('--compare', E, A).code, 0);

  // a cell in one folder only: 1; records of another screen are told as not made alike
  assert.equal(command('--compare', A, folder('fewer', whole().slice(0, 2))).code, 1);
  const pad = command('--compare', A, folder('pad', whole(), { meta: { device: 'ipad-chrome', class: 'tablet' } }));
  assert.match(pad.out, /^NOT MADE ALIKE: device laptop \/ ipad-chrome; class desktop \/ tablet\./m);
  // records whose 2D canvases were drawn in software are not made like those the card drew, nor like the old ones
  const soft = folder('soft', whole(), { meta: { raster2d: 'software' } });
  const drawn = command('--compare', A, soft);
  assert.match(drawn.out, /^after:  .*soft  \(build abc1234, desktop on laptop, 2D canvases in software\)$/m);
  assert.match(drawn.out, /^NOT MADE ALIKE: 2D canvases card \/ software\./m);
  assert.doesNotMatch(command('--compare', soft, folder('soft-too', whole(), { meta: { raster2d: 'software' } })).out, /NOT MADE ALIKE/);
  assert.match(command('--compare', soft, folder('card', whole(), { meta: { raster2d: 'card' } })).out, /^NOT MADE ALIKE: 2D canvases software \/ card\./m);

  // the review's S2: both folders' own lists say a cell was asked for, and neither could play it: 1, and it is named
  const unplayed = { id: '632-plane-jets-rest', ok: false, frames: 0, problems: ['the cell 632-plane-jets-rest did not end in 240.0 s'] };
  const lost = (name) => folder(name, whole().filter((r) => r.id !== unplayed.id), { also: [unplayed] });
  const gone = command('--compare', lost('lost-before'), lost('lost-after'));
  assert.equal(gone.code, 1);
  assert.match(gone.out, /^DIFF\s+632-plane-jets-rest\s+0\s.*\(in neither record; asked in the record before and not played there: the cell 632-plane-jets-rest did not end in 240\.0 s; asked in the record after and not played there: /m);
  assert.match(gone.last, /^3 cells, 24 frames; no frame differs by more than 0 in CIELAB; every frame has the same pixels; 1 cell was asked for and played in neither record\. NOT THE SAME: 632-plane-jets-rest$/);
  // a record that failed its own checks (a class the page did not take) proves nothing: 1, and why
  const failed = command('--compare', A, folder('failed', whole().map((r) => (r.id === '3333-disc-chain-zoom' ? { ...r, problems: ['the page says its class is mobile_low, not desktop_high (--class desktop)'] } : r))));
  assert.equal(failed.code, 1);
  assert.match(failed.out, /^DIFF\s+3333-disc-chain-zoom .*the record after failed: the page says its class is mobile_low, not desktop_high/m);
  // a file of another version of the tool is not read as a record, and is said
  const newer = command('--compare', A, folder('v2', whole().map((r) => (r.id === '3333-disc-chain-zoom' ? { ...r, golden: 2 } : r))));
  assert.equal(newer.code, 1);
  assert.match(newer.out, /^note: .*v2: 1 file is a record of another version of this tool, not read \(3333-disc-chain-zoom\.json\)$/m);
  assert.match(newer.out, /^DIFF\s+3333-disc-chain-zoom .*\(only in the record before; asked in the record after and not played there\)$/m);

  // two folders whose pages did not offer the same (their _plan.json): 1, and what one has and the other lacks is named,
  // though every frame is the same; a folder that does not say what its page offered is judged by its cells alone
  const P1 = folder('plan-before', whole(), { plan: PLAN });
  const planned = command('--compare', P1, folder('plan-after', whole(), { plan: { ...PLAN, prints: PLAN.prints.filter((p) => p !== 'weave') } }));
  assert.equal(planned.code, 1);
  assert.match(planned.out, /^THE TWO PAGES DO NOT OFFER THE SAME \(their _plan\.json\):\n  the prints the page lists: weave before only$/m);
  assert.match(planned.last, /every frame has the same pixels; the two pages do not offer the same \(the prints the page lists: weave before only\)\. NOT THE SAME: what the pages offer$/);
  const bothPlanned = command('--compare', P1, folder('plan-same', whole(), { plan: JSON.parse(JSON.stringify(PLAN)) }));
  assert.equal(bothPlanned.code, 0);
  assert.doesNotMatch(bothPlanned.out, /the plans were not compared/);
  // (and it says so, the second review's R2: a folder made with --cells, or topped up with --record --cells, has no _plan.json)
  const halfPlanned = command('--compare', P1, A);
  assert.equal(halfPlanned.code, 0);
  assert.ok(halfPlanned.out.split('\n').includes(`note: the plans were not compared: ${A} does not say what its page offered (no _plan.json); the cells alone are judged`), halfPlanned.out);
  assert.ok(command('--compare', A, P1).out.split('\n').includes(`note: the plans were not compared: ${A} does not say what its page offered (no _plan.json); the cells alone are judged`));
  assert.ok(same.out.split('\n').includes('note: the plans were not compared: neither folder says what its page offered (no _plan.json); the cells alone are judged'), same.out);

  // each side's own checks, and each folder's own list, are read for that side (the second review's t03 and t10): a
  // record before that failed its checks proves nothing either; a cell the record after asked for and could not play,
  // which the record before played, is named with the after's own reason
  const failedBefore = command('--compare', folder('failed-before', whole().map((r) => (r.id === '3333-disc-chain-zoom' ? { ...r, problems: ['the page says its class is mobile_low, not desktop_high (--class desktop)'] } : r))), A);
  assert.equal(failedBefore.code, 1);
  assert.match(failedBefore.out, /^DIFF\s+3333-disc-chain-zoom .*the record before failed: the page says its class is mobile_low, not desktop_high/m);
  const lostAfter = command('--compare', A, lost('lost-after-only'));
  assert.equal(lostAfter.code, 1);
  assert.match(lostAfter.out, /^DIFF\s+632-plane-jets-rest\s.*\(only in the record before; asked in the record after and not played there: the cell 632-plane-jets-rest did not end in 240\.0 s\)$/m);
  // what the page said of itself after the cell, its levels among it (the second review's R2): a page that stops saying
  // its levels turns the levels check off on its side, and is not the same page; the machine's counts are not its word,
  // and a record made with no view is not judged by it
  const V = { sig: '632', kind: 'E', chart: 'plane', print: 'jets', zoom: 1, quality: 'q1', gpuClass: 'desktop_high', tier: 0, floor: 0, most: 0, said: [], workers: 3, late: 0, noFrame: 0 };
  const viewed = (name, v) => folder(name, whole({ '632-plane-jets-rest': { rest: { view: v } } }));
  const VA = viewed('view-before', V);
  assert.equal(command('--compare', VA, viewed('view-same', JSON.parse(JSON.stringify(V)))).code, 0);
  assert.equal(command('--compare', VA, viewed('view-machine', { ...V, workers: 5, late: 1, noFrame: 2 })).code, 0);
  const unsaid = command('--compare', VA, viewed('view-unsaid', { ...V, floor: undefined, most: undefined }));
  assert.equal(unsaid.code, 1);
  assert.match(unsaid.out, /^DIFF\s+632-plane-jets-rest\s.*the page said of itself floor 0, then nothing, most 0, then nothing/m);
  assert.match(unsaid.last, /NOT THE SAME: 632-plane-jets-rest$/);
  assert.match(command('--compare', VA, viewed('view-tier', { ...V, tier: 1 })).out, /^DIFF\s+632-plane-jets-rest\s.*the page said of itself tier 0, then 1/m);
  assert.equal(command('--compare', A, viewed('view-after-only', V)).code, 0);
  // the words the hand's acts drew from the page are part of it (the lane's review, S1: the tool had taken them out of
  // the view before the record, so no compare read them): Play that no longer starts is not the same page; a view that
  // does not keep them, as every record of the tool before Mon 14 Dec 2026, is not judged by them
  const noPlay = command('--compare', VA, viewed('view-said', { ...V, said: ['Play did not start here'] }));
  assert.equal(noPlay.code, 1);
  assert.match(noPlay.out, /^DIFF\s+632-plane-jets-rest\s.*the page said of itself said \[\], then \["Play did not start here"\]/m);
  const { said: _said, ...older } = V;
  assert.equal(command('--compare', viewed('view-older', older), viewed('view-newer', { ...V, said: ['no slider here'] })).code, 0);
  // every key it holds the page to, and none of the machine's counts or the card's names (the review's S1: a test of
  // three keys let any other be dropped): each changed at once, and each named, the before and the after
  const SAID = ['sig', 'kind', 'chart', 'print', 'zoom', 'main', 'dec', 'dark', 'pane', 'quality', 'fluid', 'moving', 'address', 'gpuClass', 'tier', 'floor', 'most', 'said'];
  const MACHINE = ['workers', 'late', 'noFrame', 'card', 'cardOwn'];
  const W = { sig: '633', kind: 'H', chart: 'disc', print: 'chain', zoom: 2, main: 1, dec: 1, dark: true, pane: true, quality: 'q2', fluid: true, moving: true, address: '#k=633', gpuClass: 'tablet_high', tier: 1, floor: 1, most: 1, said: ['no slider here'], workers: 9, late: 2, noFrame: 3, card: 'another', cardOwn: 'another' };
  assert.deepEqual(Object.keys(W).sort(), [...SAID, ...MACHINE].sort());
  const shown = (v) => (v === undefined ? 'nothing' : JSON.stringify(v));
  const told = (k) => `${k} ${shown(V[k])}, then ${shown(W[k])}`;
  const all = command('--compare', VA, viewed('view-all', W));
  const row = all.out.split('\n').find((l) => /^DIFF\s+632-plane-jets-rest\s/.test(l)) || '';
  assert.equal(all.code, 1);
  for (const k of SAID) assert.ok(row.includes(told(k)), `the view's ${k} is compared: ${row}`);
  for (const k of MACHINE) assert.ok(!row.includes(told(k)), `the view's ${k} is the machine's, not compared: ${row}`);

  // what cannot run: 2, with the reason
  for (const [args, why] of [
    [['--compare', A, path.join(dir, 'nowhere')], /no such folder/],
    [['--compare', A, fs.mkdtempSync(path.join(dir, 'empty-'))], /no record in/],
    [['--compare', A], /--compare needs a value/],
    [['--compare', A, B, '--tol', '-1'], /--tol is a distance/],
    [['--compare', A, B, '--record', dir], /one at a time/],
    [['--frobnicate'], /unknown argument --frobnicate/],
    [['--list', '--class', 'watch'], /no such class: watch \(desktop, tablet, phone, phone-low, phone-mid\)/],
    [['--list', '--device', 'pixel-11'], /no such device: pixel-11/],
    [['--list', '--without', 'wind'], /--without takes time, card, workers, frame: not wind/],
    [['--list', '--cells', '3333-disc-chain-wobble', '--html', path.join(A, 'index.html')], /no such motion in 3333-disc-chain-wobble/],
    [['--list', '--html', path.join(dir, 'no-page.html')], /no built page at .*no-page\.html/],
    [[], /node tools\/golden-frames\.mjs --against <git rev>/],
  ]) { const r = command(...args); assert.equal(r.code, 2, args.join(' ')); assert.match(r.err, why, args.join(' ')); }

  // the cells by their names are listed with no browser, and the help is the tool's head
  const list = command('--list', '--cells', '3333-disc-chain-zoom,star2222-riemann-scrolls-play1', '--html', path.join(A, 'index.html'));
  assert.equal(list.code, 0, list.err);
  assert.match(list.out, /^3333-disc-chain-zoom\s+#k=3333&chart=disc&print=chain  90 frames\nstar2222-riemann-scrolls-play1\s+#k=\*2222&chart=riemann&print=scrolls&dec=0  64 frames\n2 cells \(cells\)\n$/);
  const help = command('--help');
  assert.equal(help.code, 0);
  assert.match(help.out, /^golden-frames\.mjs — a refactor is proven by its frames/);
  for (const flag of ['--against', '--record', '--compare', '--list', '--sample', '--full', '--cells', '--class', '--device', '--html', '--jobs', '--tol', '--no-facts', '--keep', '--keep-frames', '--no-stills', '--without', '--raw', '--out', '--card-2d']) assert.ok(help.out.includes(flag), `the help tells of ${flag}`);
  // and it says what the page's 2D canvases are in a record: the browser's software drawing, not a device's card
  assert.match(help.out, /--disable-accelerated-2d-canvas/);
  assert.match(help.out, /not what a device's card draws; WebGL[\s\S]*?is the card's, untouched/);
});

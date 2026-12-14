// gl-math.js's 3-vectors and turns: the same bits as the copies they replaced.
// Until Sun 13 Dec 2026 dot3, cross3 and norm3 were written out in sphere.js, sphere-draw.js (norm3), sphere-dashes.js
// and gl3-mesh.js (as dot, cross, norm); xform3 in sphere-draw.js and sphere-dashes.js; xformMat3 in sphere-draw.js;
// rodrigues in sphere.js. They are gl-math.js's now. A merge is made only where the bodies give the same bits
// (LESSONS.md, section 4), so the copies stand below as they were, and every helper is held to them, number for
// number (Object.is: NaN is NaN, and +0 is not -0), over the sphere's own groups, points and frames and over values
// from the smallest to the largest. A helper written another way (a product bracketed otherwise, a division made a
// multiplication) would move the page's numbers in the last bit, and fails here. sphere-gl.js still holds
// rodriguesSO3, transpSO3 and xform3, and adopts these with the levers' wave: its transpSO3 stands below too.
import test from 'node:test';
import assert from 'node:assert/strict';
import { dot3, cross3, norm3, apply3, mul3, transpose3, rodrigues } from '../src/gl-math.js';
import { dot, cross, norm } from '../src/gl3-mesh.js';
import { xform3 } from '../src/sphere-draw.js';
import { SPHERE_FAMILIES, defaultSphere, sphereGroup, sceneSphere } from '../src/sphere.js';

// ---- the copies, as they stood (85bd60c) ----
const I3 = [1, 0, 0, 0, 1, 0, 0, 0, 1];
const was = {
  // sphere.js; sphere-dashes.js; gl3-mesh.js `dot`
  dot3: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  // sphere.js; sphere-dashes.js (over three lines); gl3-mesh.js `cross`
  cross3: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  // sphere.js; sphere-draw.js; sphere-dashes.js; gl3-mesh.js `norm` (its argument named a)
  norm3: (v) => {
    const l = Math.hypot(v[0], v[1], v[2]) || 1;
    return [v[0] / l, v[1] / l, v[2] / l];
  },
  // sphere-draw.js; sphere-dashes.js
  xform3: (M, q) => [
    M[0] * q[0] + M[1] * q[1] + M[2] * q[2],
    M[3] * q[0] + M[4] * q[1] + M[5] * q[2],
    M[6] * q[0] + M[7] * q[1] + M[8] * q[2],
  ],
  // sphere-draw.js
  xformMat3: (A, B) => [
    A[0] * B[0] + A[1] * B[3] + A[2] * B[6], A[0] * B[1] + A[1] * B[4] + A[2] * B[7], A[0] * B[2] + A[1] * B[5] + A[2] * B[8],
    A[3] * B[0] + A[4] * B[3] + A[5] * B[6], A[3] * B[1] + A[4] * B[4] + A[5] * B[7], A[3] * B[2] + A[4] * B[5] + A[5] * B[8],
    A[6] * B[0] + A[7] * B[3] + A[8] * B[6], A[6] * B[1] + A[7] * B[4] + A[8] * B[7], A[6] * B[2] + A[7] * B[5] + A[8] * B[8],
  ],
  // sphere.js
  rodrigues(wx, wy, wz) {
    const th = Math.hypot(wx, wy, wz);
    if (!(th > 1e-12)) return I3.slice();
    const kx = wx / th, ky = wy / th, kz = wz / th, c = Math.cos(th), s = Math.sin(th), t = 1 - c;
    return [
      c + kx * kx * t, kx * ky * t - kz * s, kx * kz * t + ky * s,
      ky * kx * t + kz * s, c + ky * ky * t, ky * kz * t - kx * s,
      kz * kx * t - ky * s, kz * ky * t + kx * s, c + kz * kz * t,
    ];
  },
  // sphere-gl.js (still there; it adopts transpose3 with the levers' wave)
  transpSO3: (M) => [
    M[0], M[3], M[6],
    M[1], M[4], M[7],
    M[2], M[5], M[8],
  ],
};

// ---- the inputs ----
// The sphere's own: every element of the groups of its families and of some axial ones, their columns, the comma's
// point, and the cone points and frames of the scene the painters turn (disc-paint-sphere.js: the view times c.p, c.T).
const SIGS = [...SPHERE_FAMILIES.map((f) => f.replace(/n/g, '5')), '22', '*22', '3*', '3x', '22(13)', '*22(13)', '2*(13)', '*22(99)', '223', '2*3'];
const realVecs = [], realMats = [];
for (const sig of SIGS) {
  const st = defaultSphere(sig);
  for (const g of st.group) realMats.push(g.M), realVecs.push([g.M[0], g.M[3], g.M[6]], [g.M[2], g.M[5], g.M[8]]);
  realVecs.push(sphereGroup(st).p0);
  for (const c of sceneSphere(st).cones || []) { realVecs.push(c.p); if (c.T) realMats.push(c.T); }
}
// And values of every size and sign, and those at the edges (seeded, so a failure comes back the same).
let seed = 0x9e3779b9;
const rnd = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const SCALES = [0, 5e-324, 1e-300, 1e-160, 1e-13, 1e-12, 1e-8, 0.5, 1, 2, Math.PI, 1e4, 1e20, 1e154, 1e300, 1.7976931348623157e308];
const EDGES = [0, -0, NaN, Infinity, -Infinity, 1, -1, 5e-324];
const num = () => (rnd() < 0.08 ? EDGES[Math.floor(rnd() * EDGES.length)] : (rnd() < 0.5 ? -1 : 1) * SCALES[Math.floor(rnd() * SCALES.length)] * (0.25 + 1.5 * rnd()));
const vecs = [...realVecs, ...Array.from({ length: 2000 }, () => [num(), num(), num()])];
const mats = [...realMats, ...Array.from({ length: 2000 }, () => Array.from({ length: 9 }, num))];
const at = (list, i, k) => list[(i * k + 7) % list.length];

const sameBits = (a, b) => (Array.isArray(a)
  ? Array.isArray(b) && a.length === b.length && a.every((x, i) => Object.is(x, b[i]))
  : Object.is(a, b));
function holds(name, mine, theirs, argsList) {
  let differ = 0, first = null;
  for (const args of argsList) {
    const a = mine(...args), b = theirs(...args);
    if (!sameBits(a, b)) { differ++; first = first || { args, a, b }; }
  }
  assert.equal(differ, 0, `${name}: ${differ} of ${argsList.length} differ, first ${JSON.stringify(first)}`);
}

test('the sphere\'s groups and scenes give inputs enough to tell two bodies apart', () => {
  assert.ok(realVecs.length > 2000 && realMats.length > 1000, `${realVecs.length} vectors, ${realMats.length} matrices`);
});

test('dot3, cross3 and norm3 give the bits of the copies they replaced', () => {
  holds('dot3', dot3, was.dot3, vecs.map((v, i) => [v, at(vecs, i, 7919)]));
  holds('cross3', cross3, was.cross3, vecs.map((v, i) => [v, at(vecs, i, 7919)]));
  holds('norm3', norm3, was.norm3, vecs.map((v) => [v]));
  assert.deepEqual(norm3([0, 0, 0]), [0, 0, 0], 'a vector of length 0 stays as it is');
});

test('apply3 gives the bits of xform3, and mul3 of xformMat3', () => {
  holds('apply3', apply3, was.xform3, mats.map((M, i) => [M, at(vecs, i, 104729)]));
  holds('mul3', (A, B) => mul3(A, B), was.xformMat3, mats.map((A, i) => [A, at(mats, i, 15485863)]));
});

test('rodrigues gives the bits of sphere.js\'s, its identity a new array each time; transpose3 those of transpSO3', () => {
  const turns = [
    ...realVecs.flatMap((v) => [v, [v[0] * 0.3, v[1] * 0.3, v[2] * 0.3], [v[0] * 1e-13, v[1] * 1e-13, v[2] * 1e-13]]),
    ...vecs.slice(realVecs.length),
    [0, 0, 0], [-0, -0, -0], [1e-12, 0, 0], [1.0000000000000002e-12, 0, 0], [5.8e-13, 5.8e-13, 5.8e-13], [NaN, 0, 0],
  ];
  holds('rodrigues', rodrigues, was.rodrigues, turns);
  const a = rodrigues(0, 0, 0), b = rodrigues(0, 0, 0);
  assert.ok(Array.isArray(a) && a !== b, 'the identity is a new array, as I3.slice() was');
  holds('transpose3', transpose3, was.transpSO3, mats.map((M) => [M]));
});

test('the names other files still take from gl3-mesh.js and sphere-draw.js are gl-math.js\'s own functions', () => {
  assert.equal(dot, dot3);
  assert.equal(cross, cross3);
  assert.equal(norm, norm3);
  assert.equal(xform3, apply3);
});

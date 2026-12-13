// h3.js — hyperbolic 3-space as the hyperboloid x² + y² + z² − w² = −1, and its picture in the Poincaré ball.
// Pure: no DOM.
//
//   a point      P = [x, y, z, w];  the ball: P -> (x, y, z) / (1 + w)
//   the paper    the plane z = 0: the hyperbolic plane of h2.js, [x, y, w] -> [x, y, 0, w]. In the ball it is the flat
//                equatorial disc, and there it is the Poincaré disc itself.
//   an isometry  a 4 x 4 matrix, row-major in an array of 16
//
// Everything the page moves is moved by isometries of this space, so every motion is rigid in the hyperbolic sense:
// a flap turns about a geodesic of the paper, a mirror's copy makes a half-turn about its mirror line under the paper.

export function ident4() { return [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]; }
export function mul4(A, B, out = new Array(16)) {
  const r = new Array(16);
  for (let i = 0; i < 4; i++) {
    const a0 = A[4 * i], a1 = A[4 * i + 1], a2 = A[4 * i + 2], a3 = A[4 * i + 3];
    r[4 * i] = a0 * B[0] + a1 * B[4] + a2 * B[8] + a3 * B[12];
    r[4 * i + 1] = a0 * B[1] + a1 * B[5] + a2 * B[9] + a3 * B[13];
    r[4 * i + 2] = a0 * B[2] + a1 * B[6] + a2 * B[10] + a3 * B[14];
    r[4 * i + 3] = a0 * B[3] + a1 * B[7] + a2 * B[11] + a3 * B[15];
  }
  for (let i = 0; i < 16; i++) out[i] = r[i];
  return out;
}
/** An isometry of the paper (3 x 3, h2.js) as the isometry of space that leaves z alone. */
export function embed(g, out = new Array(16)) {
  out[0] = g[0]; out[1] = g[1]; out[2] = 0; out[3] = g[2];
  out[4] = g[3]; out[5] = g[4]; out[6] = 0; out[7] = g[5];
  out[8] = 0; out[9] = 0; out[10] = 1; out[11] = 0;
  out[12] = g[6]; out[13] = g[7]; out[14] = 0; out[15] = g[8];
  return out;
}
/**
 * The rotation of space by phi about the geodesic of the paper with unit normal n = [nx, ny, nw] (h2.js): it turns n
 * toward +z. A point of the paper at the signed distance d from the line (sinh d = form(x, n)) goes to the height
 * sinh d · sin phi: phi > 0 lifts the side n points to. At phi = ±π it is, on the paper, the reflection in the line.
 */
export function rotLine(n, phi, out = new Array(16)) {
  const c = Math.cos(phi) - 1, s = Math.sin(phi);
  const N = [n[0], n[1], 0, n[2]], JN = [n[0], n[1], 0, -n[2]];
  // M = I + c (N (JN)ᵀ + E (JE)ᵀ) + s (E (JN)ᵀ − N (JE)ᵀ),  E = e_z, JE = e_z
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
    const ei = i === 2 ? 1 : 0, ej = j === 2 ? 1 : 0;
    out[4 * i + j] = (i === j ? 1 : 0) + c * (N[i] * JN[j] + ei * ej) + s * (ei * JN[j] - N[i] * ej);
  }
  return out;
}
/**
 * The translation of space by the height h along the geodesic that leaves the paper at right angles through the point
 * c = [x, y, w] of the paper: a rigid lift of whatever lies round c (toward +z for h > 0).
 */
export function liftAt(c, h, out = new Array(16)) {
  const ch = Math.cosh(h) - 1, sh = Math.sinh(h);
  const C = [c[0], c[1], 0, c[2]], JC = [c[0], c[1], 0, -c[2]];
  // C -> cosh h C + sinh h E, E -> sinh h C + cosh h E; form(C, C) = −1, so x's part along C is −form(x, C) C
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
    const ei = i === 2 ? 1 : 0, ej = j === 2 ? 1 : 0;
    out[4 * i + j] = (i === j ? 1 : 0) + ch * (ei * ej - C[i] * JC[j]) + sh * (C[i] * ej - ei * JC[j]);
  }
  return out;
}

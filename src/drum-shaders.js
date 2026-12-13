// drum-shaders.js — the Drum print's GLSL: the motion of a drum skin on the fluid's own ground (the box of a flat or
// hyperbolic piece, the cube of a ball), and how the skin is painted into the fluid's ink. drum-gl.js runs these.
//
// A place of the skin has four numbers: its height u, its speed v, and Φ, the two parts of its swing at the bow's
// own pitch (what a lock-in amplifier keeps: Φ follows 2·u·e^(−iθ), θ the bow's phase). One step is
//   v += dt·(c²·Δu − κ²·u + ν·Δv + F·W),   v /= 1 + dt·γ,   u += dt·v
// with Δ the surface's own Laplacian, W where the bow touches, and γ larger in an open end (a cusp, a funnel), which
// lets a wave leave and sends none back. A place outside the surface's own piece of the ground is given the value
// its image inside has (the fold tables fluid-gl-step.js bakes), so a mirror is a free edge and a cone point is
// smooth, with no rule of their own.

import { GLSL_HDR, HYP_MINKOWSKI_GLSL } from './fluid-shaders-common.js';
import { ROSETTE_GLSL } from './fluid-shaders-sim.js';
import { TIP_INK } from './fluid-veil.js';

/** The most places a bow's touch is told to a flat or hyperbolic pass; to a ball's; the most cusps. */
export const MAX_DRUM_SPOTS = 48;
export const MAX_DRUM_SPOTS_S = 128;
export const MAX_DRUM_TIPS = 12;

/** The heights in a cusp between which a wave is taken up, and r² in the disc between which a funnel takes it up. */
export const DRUM_TIP_TAKES = [0.45, 0.95];
export const DRUM_FLARE_TAKES = [0.78, 0.92];

const f = (x) => (Number.isInteger(x) ? `${x}.0` : String(x));

// (the ground's own numbers, as fluid-gl.js's setDomainModeUniforms sets them, and the open ends)
const GROUND_GLSL = `
uniform int uMode;
uniform int uFrieze;
uniform vec2 uDomCenter;
uniform vec2 uDomHalf;
uniform int uHasFunnel;
uniform int uTipCount;
uniform vec3 uTip[${MAX_DRUM_TIPS}];
` + HYP_MINKOWSKI_GLSL + ROSETTE_GLSL + `
// How far into an open end the place uv of a hyperbolic piece is (0: not at all, 1: wholly), and how much of the
// ink is shown there, as the fluid shows it.
float endsAt(vec2 uv, out float ink) {
  vec2 z = uvToZ(uv, uDomCenter, uDomHalf);
  float r2 = dot(z, z), a = 0.0;
  ink = 1.0;
  // (beyond the disc's rim the box has no surface)
  if (r2 >= 0.995) { ink = 0.0; return 1.0; }
  if (uTipCount > 0) {
    vec3 p = fromDisc(z);
    float least = 1e9;
    for (int i = 0; i < ${MAX_DRUM_TIPS}; i++) {
      if (i >= uTipCount) break;
      least = min(least, dot(uTip[i], p));
    }
    float s = -log(max(least, 1e-9));
    a = smoothstep(${f(DRUM_TIP_TAKES[0])}, ${f(DRUM_TIP_TAKES[1])}, s);
    ink = 1.0 - smoothstep(${f(TIP_INK[0])}, ${f(TIP_INK[1])}, s);
  }
  if (uHasFunnel != 0) {
    a = max(a, smoothstep(${f(DRUM_FLARE_TAKES[0])}, ${f(DRUM_FLARE_TAKES[1])}, r2));
    ink = min(ink, smoothstep(0.935, 0.84, r2));
  }
  return a;
}
// The same for a flat piece: a frieze's band and a rosette's disc end where their picture ends.
float inkFlat(vec2 uv) {
  float ink = uRosette.x > 0.0 ? rosetteInk(uv) : 1.0;
  if (uFrieze != 0) ink *= smoothstep(0.0, 0.05, uv.y) * smoothstep(1.0, 0.95, uv.y);
  return ink;
}`;

// (a cell of the skin's grid by its index: a flat piece comes round, a frieze's band and a hyperbolic box end)
const SKIN_IDX_GLSL = `
uniform int uRes;
ivec2 skinIdx(ivec2 c) {
  if (uMode == 1) {
    int x = c.x - uRes * int(floor(float(c.x) / float(uRes)));
    int y = uFrieze != 0 ? clamp(c.y, 0, uRes - 1) : (c.y - uRes * int(floor(float(c.y) / float(uRes))));
    return ivec2(x, y);
  }
  return clamp(c, ivec2(0), ivec2(uRes - 1));
}`;

// (the fold table's cell, fluid-shaders-sim.js: x below −1.5 where the ground is no surface, |zw| = 1 where the cell
// has an image inside the piece, at (|x|, y))
const FOLD_READ_GLSL = `
  vec4 fS = texelFetch(uFold, ij, 0);
  bool dead = fS.x < -1.5;
  bool folded = !dead && dot(fS.zw, fS.zw) >= 0.25;`;

/** Where the bow touches, flat and hyperbolic: W, a bell at each of its places and at their images. */
export const DRUM_BOW_FS = GLSL_HDR + GROUND_GLSL + SKIN_IDX_GLSL + `
uniform int uSpotCount;
uniform vec3 uSpot[${MAX_DRUM_SPOTS}];
uniform float uRad2;
uniform vec2 uE1;
uniform vec2 uE2;
uniform int uSymCount;
uniform vec4 uSymM[12];
uniform vec2 uSymT[12];
out vec4 o;
void main() {
  vec2 uv = gl_FragCoord.xy / float(uRes);
  float w = 0.0;
  if (uMode == 0) {
    vec3 p = fromDisc(uvToZ(uv, uDomCenter, uDomHalf));
    for (int i = 0; i < ${MAX_DRUM_SPOTS}; i++) {
      if (i >= uSpotCount) break;
      vec3 q = uSpot[i];
      float ch = p.z * q.z - p.x * q.x - p.y * q.y;
      w += exp(-2.0 * max(0.0, ch - 1.0) / uRad2);
    }
  } else {
    for (int i = 0; i < ${MAX_DRUM_SPOTS}; i++) {
      if (i >= uSpotCount) break;
      vec2 s = uSpot[i].xy;
      for (int k = 0; k < 12; k++) {
        if (k >= uSymCount) break;
        vec4 M = uSymM[k];
        vec2 d = uv - vec2(M.x * s.x + M.y * s.y + uSymT[k].x, M.z * s.x + M.w * s.y + uSymT[k].y);
        d.x -= floor(d.x + 0.5);
        if (uFrieze == 0) d.y -= floor(d.y + 0.5);
        vec2 dc = d.x * uE1 + d.y * uE2;
        w += exp(-dot(dc, dc) / uRad2);
      }
    }
  }
  o = vec4(w, 0.0, 0.0, 1.0);
}`;

/** One step of the skin, flat and hyperbolic. */
export const DRUM_STEP_FS = GLSL_HDR + GROUND_GLSL + SKIN_IDX_GLSL + `
uniform sampler2D uSkin;
uniform sampler2D uFold;
uniform sampler2D uBow;
uniform vec2 uCell;
uniform vec3 uG;
uniform float uDt;
uniform float uC2;
uniform float uK2;
uniform float uNu;
uniform float uGamma;
uniform float uTakes;
uniform float uForce;
uniform float uKick;
uniform float uLock;
uniform vec2 uPhase;
out vec4 o;
vec4 skinAt(ivec2 c) { return texelFetch(uSkin, skinIdx(c), 0); }
vec4 skinLin(vec2 uv) {
  vec2 p = uv * float(uRes) - 0.5, i = floor(p), t = p - i;
  ivec2 c = ivec2(i);
  return mix(mix(skinAt(c), skinAt(c + ivec2(1, 0)), t.x), mix(skinAt(c + ivec2(0, 1)), skinAt(c + ivec2(1, 1)), t.x), t.y);
}
float bowLin(vec2 uv) {
  vec2 p = uv * float(uRes) - 0.5, i = floor(p), t = p - i;
  ivec2 c = ivec2(i);
  return mix(mix(texelFetch(uBow, skinIdx(c), 0).r, texelFetch(uBow, skinIdx(c + ivec2(1, 0)), 0).r, t.x),
             mix(texelFetch(uBow, skinIdx(c + ivec2(0, 1)), 0).r, texelFetch(uBow, skinIdx(c + ivec2(1, 1)), 0).r, t.x), t.y);
}
void main() {
  ivec2 ij = ivec2(gl_FragCoord.xy);
  vec2 uv = gl_FragCoord.xy / float(uRes);` + FOLD_READ_GLSL + `
  if (dead) { o = vec4(0.0); return; }
  // (a rosette's skin is held at its rim, as a drum's is)
  if (uMode == 1 && uRosette.x > 0.0 && length(uv - 0.5) >= uRosette.x) { o = vec4(0.0); return; }
  vec4 C, L, R, B, T, X = vec4(0.0);
  float W;
  bool skew = uMode == 1 && uG.z != 0.0;
  if (!folded) {
    C = skinAt(ij);
    L = skinAt(ij + ivec2(-1, 0)); R = skinAt(ij + ivec2(1, 0));
    B = skinAt(ij + ivec2(0, -1)); T = skinAt(ij + ivec2(0, 1));
    if (skew) X = skinAt(ij + ivec2(1, 1)) - skinAt(ij + ivec2(-1, 1)) - skinAt(ij + ivec2(1, -1)) + skinAt(ij + ivec2(-1, -1));
    W = texelFetch(uBow, ij, 0).r;
  } else {
    // (the cell's image inside the piece: the same step, taken there)
    uv = vec2(abs(fS.x), fS.y);
    float d = 1.0 / float(uRes);
    C = skinLin(uv);
    L = skinLin(uv - vec2(d, 0.0)); R = skinLin(uv + vec2(d, 0.0));
    B = skinLin(uv - vec2(0.0, d)); T = skinLin(uv + vec2(0.0, d));
    if (skew) X = skinLin(uv + vec2(d, d)) - skinLin(uv + vec2(-d, d)) - skinLin(uv + vec2(d, -d)) + skinLin(uv + vec2(-d, -d));
    W = bowLin(uv);
  }
  vec2 lap;
  float nu = uNu, takes = 0.0;
  if (uMode == 0) {
    float lam = lamH(uv, uDomCenter, uDomHalf);
    lap = ((R.xy + L.xy - 2.0 * C.xy) * uCell.x + (T.xy + B.xy - 2.0 * C.xy) * uCell.y) / (lam * lam);
    nu *= lam;
    float ink;
    takes = endsAt(uv, ink);
  } else {
    lap = uG.x * (R.xy + L.xy - 2.0 * C.xy) + uG.y * (T.xy + B.xy - 2.0 * C.xy) + uG.z * X.xy;
  }
  float u = C.x, v = C.y;
  v += uDt * (uC2 * lap.x - uK2 * u + nu * lap.y + uForce * W);
  v = v / (1.0 + uDt * (uGamma + uTakes * takes)) + uKick * W;
  u += uDt * v;
  vec2 phi = C.zw + uLock * (2.0 * u * vec2(uPhase.x, -uPhase.y) - C.zw);
  if (!(u * u + v * v < 1e30)) { o = vec4(0.0); return; }
  o = vec4(u, v, phi);
}`;

// (how the two means are kept: each its own texel; x the mean now, y its peak, which falls slowly, z its peak over
// the last minute. uFresh: the peak begins again. The motion's mean leaves out the whole skin's bob, its mean height
// and speed, which the fourth texel has: a struck skin bobs as one, slowly, and the picture is of the wave on it.
// The third texel has the bowed swing's own phase: the turn e^(iφ)
// for which Re(Φ·e^(−iφ)) holds the most of the swing, which is half the angle of the mean of Φ². Near a pitch the
// surface rings at, that part is the standing wave itself, and the lines where it is nought are its figure. Of the
// two turns half a circle apart the one nearer the last is kept, so the figure never changes sign under the eye.)
const MEAN_KEEP_GLSL = `
  vec4 prev = texelFetch(uPrev, ivec2(which, 0), 0);
  if (which == 2) {
    bool again = uFresh.x > 0.5;
    float len = length(two);
    vec2 d = vec2(1.0, 0.0);
    if (len > 1e-30) {
      vec2 c2 = two / len;
      d = vec2(sqrt(max(0.0, 0.5 * (1.0 + c2.x))), sqrt(max(0.0, 0.5 * (1.0 - c2.x))));
      if (c2.y < 0.0) d.y = -d.y;
      if (!again && dot(prev.xy, prev.xy) > 0.25) {
        if (dot(prev.xy, d) < 0.0) d = -d;
        vec2 e = mix(d, prev.xy, uKeep.x);
        float l = length(e);
        if (l > 1e-4) d = e / l;
      }
    } else if (!again && dot(prev.xy, prev.xy) > 0.25) {
      d = prev.xy;
    }
    // (z: how much of the swing is that one standing wave, 0 to 1)
    o = vec4(d, wsum > 0.0 && sum > 0.0 ? clamp(len / sum, 0.0, 1.0) : 0.0, 1.0);
    return;
  }
  vec2 bar = wsum > 0.0 ? two / wsum : vec2(0.0);
  if (which == 3) { o = vec4(bar, 0.0, 1.0); return; }
  float m = wsum > 0.0 ? sum / wsum : 0.0;
  if (which == 1) m = max(0.0, m - bar.x * bar.x - bar.y * bar.y * uInvOm2);
  bool fresh = (which == 0 ? uFresh.x : uFresh.y) > 0.5;
  float mean = fresh ? m : mix(m, prev.x, uKeep.x);
  float peak = fresh ? mean : max(mean, prev.y * uKeep.y);
  o = vec4(mean, peak, max(mean, prev.z * uKeep.z), 1.0);`;

// (one place's share of the sums: `sum` of |Φ|² or of the motion, `two` of Φ² or of the height and the speed)
const MEAN_ADD_GLSL = `
      if (which == 2) { two += w * vec2(s.z * s.z - s.w * s.w, 2.0 * s.z * s.w); sum += w * dot(s.zw, s.zw); }
      else if (which == 0) sum += w * dot(s.zw, s.zw);
      else { two += w * s.xy; sum += w * (s.x * s.x + s.y * s.y * uInvOm2); }
      wsum += w;`;

/**
 * The skin's mean swing over the surface's own piece, into a picture of four texels: the first has the mean of
 * |Φ|² (the bowed swing), the second that of u² + (v/ω)² (whatever moves, but for the whole skin's bob), the third
 * the bowed swing's own phase, the fourth the bob. Open ends do not count.
 */
export const DRUM_MEAN_FS = GLSL_HDR + GROUND_GLSL + `
uniform int uRes;
uniform sampler2D uSkin;
uniform sampler2D uFold;
uniform sampler2D uPrev;
uniform float uInvOm2;
uniform vec2 uFresh;
uniform vec3 uKeep;
out vec4 o;
void main() {
  int which = int(gl_FragCoord.x);
  float sum = 0.0, wsum = 0.0;
  vec2 two = vec2(0.0);
  for (int j = 0; j < 32; j++) {
    for (int i = 0; i < 32; i++) {
      ivec2 ij = ivec2((vec2(float(i), float(j)) + 0.5) * float(uRes) / 32.0);` + FOLD_READ_GLSL.replace(/\n {2}/g, '\n      ') + `
      if (dead || folded) continue;
      vec2 uv = (vec2(ij) + 0.5) / float(uRes);
      float w = 1.0;
      if (uMode == 0) {
        float ink, lam = lamH(uv, uDomCenter, uDomHalf);
        w = lam * lam * (1.0 - endsAt(uv, ink));
      } else if (uRosette.x > 0.0 && length(uv - 0.5) >= uRosette.x) {
        w = 0.0;
      }
      vec4 s = texelFetch(uSkin, ij, 0);` + MEAN_ADD_GLSL + `
    }
  }` + MEAN_KEEP_GLSL + `
}`;

/**
 * What of the skin is shown, cell by cell: its height and its bowed swing, each against its own mean. The swing's
 * mean is a peak that falls slowly, so a figure that dies away is seen to; a struck wave's is the motion there is
 * now, so the wave is as clear at its end as at its start (uHold: but never drawn more than that much larger than
 * against its peak). The swing is turned to its own phase: y the standing wave, z what is left. Kept in a picture
 * that the paint may read between cells.
 */
const SHOWN_GLSL = `
  vec4 mP = texelFetch(uMean, ivec2(0, 0), 0), mU = texelFetch(uMean, ivec2(1, 0), 0);
  vec2 turn = texelFetch(uMean, ivec2(2, 0), 0).xy;
  float bob = texelFetch(uMean, ivec2(3, 0), 0).x;
  float gP = inversesqrt(max(max(mP.y, uFloor * mP.z), 1e-30));
  float gU = inversesqrt(max(max(mU.x, uHold * mU.y), 1e-30));
  vec2 sw = vec2(s.z * turn.x + s.w * turn.y, s.w * turn.x - s.z * turn.y) * gP;`;

export const DRUM_SHOWN_FS = GLSL_HDR + `
uniform sampler2D uSkin;
uniform sampler2D uMean;
uniform float uFloor;
uniform float uHold;
out vec4 o;
void main() {
  vec4 s = texelFetch(uSkin, ivec2(gl_FragCoord.xy), 0);` + SHOWN_GLSL + `
  o = vec4(clamp((s.x - bob) * gU, -30.0, 30.0), clamp(sw, -30.0, 30.0), 1.0);
}`;

// (the skin's ink at a place, from what is shown of it there: s = (height, the standing wave, the rest of the
// swing), each against its mean. The skin is one ink, more of it on a crest and less in a trough, in two tones;
// where the standing wave is small against the mean swing, sand lies.)
const INK_GLSL = `
uniform sampler2D uMean;
uniform vec2 uSlow;
uniform float uLockShow;
uniform float uShow;
uniform float uGain;
uniform float uBase;
uniform float uSwing;
uniform vec3 uInkA;
uniform vec3 uInkB;
uniform vec3 uSandCol;
uniform float uSand;
uniform float uSandK;
uniform float uFloor;
vec4 drumInk(vec4 s, float ink, float takes) {
  float h = uShow * mix(s.x, s.y * uSlow.x - s.z * uSlow.y, uLockShow);
  float t = tanh(uGain * h);
  float amt = clamp(uBase + uSwing * t, 0.0, 1.0);
  vec3 col = mix(uInkB, uInkA, 0.5 + 0.5 * t);
  vec4 mP = texelFetch(uMean, ivec2(0, 0), 0);
  // (s has Φ against its peak; the sand goes by the mean now, and lies only while a figure stands)
  float q = s.y * s.y * max(max(mP.y, uFloor * mP.z), 1e-30) / max(mP.x, 1e-30);
  float loud = mP.z > 0.0 ? smoothstep(0.02, 0.15, mP.x / mP.z) : 0.0;
  float sand = uSand * uLockShow * uShow * loud * (1.0 - takes) * exp(-q / uSandK);
  return vec4(mix(col * amt, uSandCol, sand), mix(amt, 1.0, sand)) * ink;
}`;

/** The skin into the fluid's ink, flat and hyperbolic: every cell of the ink's grid, through its own fold table. */
export const DRUM_PAINT_FS = GLSL_HDR + GROUND_GLSL + INK_GLSL + `
uniform int uRes;
uniform float uSkinRes;
uniform sampler2D uShown;
uniform sampler2D uFoldDye;
out vec4 o;
// (a cubic B-spline of the shown skin by four looks between its cells: smooth in its slopes too, which the fluid's
// display lights)
vec4 skinCubic(vec2 uv) {
  vec2 st = uv * uSkinRes - 0.5, i = floor(st), t = st - i, t2 = t * t, t3 = t2 * t;
  vec2 w0 = (1.0 - 3.0 * t + 3.0 * t2 - t3) / 6.0, w1 = (4.0 - 6.0 * t2 + 3.0 * t3) / 6.0;
  vec2 w2 = (1.0 + 3.0 * t + 3.0 * t2 - 3.0 * t3) / 6.0, w3 = t3 / 6.0;
  vec2 g0 = w0 + w1, g1 = w2 + w3;
  vec2 p0 = (i - 0.5 + w1 / g0) / uSkinRes, p1 = (i + 1.5 + w3 / g1) / uSkinRes;
  return g0.y * (g0.x * textureLod(uShown, vec2(p0.x, p0.y), 0.0) + g1.x * textureLod(uShown, vec2(p1.x, p0.y), 0.0))
       + g1.y * (g0.x * textureLod(uShown, vec2(p0.x, p1.y), 0.0) + g1.x * textureLod(uShown, vec2(p1.x, p1.y), 0.0));
}
void main() {
  vec2 uv = gl_FragCoord.xy / float(uRes);
  float ink = 1.0, takes = 0.0;
  // (a frieze's band and a rosette's disc are where the cell itself is, whatever its image)
  if (uMode != 0) ink = inkFlat(uv);
  vec4 fD = texelFetch(uFoldDye, ivec2(gl_FragCoord.xy), 0);
  if (fD.z <= 0.5) uv = fD.xy;
  if (uMode == 0) takes = endsAt(uv, ink);
  if (ink <= 0.0) { o = vec4(0.0); return; }
  o = drumInk(skinCubic(uv), ink, takes);
}`;

// ---- a ball: the skin on the fluid's cube, with no fold (what is bowed alike at every image stays alike)

/** Where the bow touches a ball: every image of each of its places. */
export const DRUM_BOW_S_SPEC = {
  uniforms: `uniform int uRes;
uniform int uSpotCount;
uniform vec3 uSpot[${MAX_DRUM_SPOTS_S}];
uniform float uRad2;`,
  evalBody: `  vec3 p = cubeUnitPre(face, st, invLen);
  float w = 0.0;
  for (int i = 0; i < ${MAX_DRUM_SPOTS_S}; i++) {
    if (i >= uSpotCount) break;
    w += exp(-2.0 * max(0.0, 1.0 - dot(p, uSpot[i])) / uRad2);
  }
  return vec4(w, 0.0, 0.0, 1.0);`,
};

/** One step of a ball's skin. Its neighbours are looked up one cell's width along the face's own two directions. */
export const DRUM_STEP_S_SPEC = {
  uniforms: `uniform int uRes;
uniform samplerCube uSkin;
uniform samplerCube uBow;
uniform float uDt;
uniform float uC2;
uniform float uK2;
uniform float uNu;
uniform float uGamma;
uniform float uForce;
uniform float uKick;
uniform float uLock;
uniform vec2 uPhase;`,
  evalBody: `  vec3 p = cubeUnitPre(face, st, invLen);
  vec3 e1, e2;
  faceFrame(face, p, e1, e2);
  float delta = (2.0 / float(uRes)) * invLen, c = cos(delta), s = sin(delta);
  vec4 C = textureLod(uSkin, p, 0.0);
  vec4 around = textureLod(uSkin, c * p + s * e1, 0.0) + textureLod(uSkin, c * p - s * e1, 0.0)
              + textureLod(uSkin, c * p + s * e2, 0.0) + textureLod(uSkin, c * p - s * e2, 0.0);
  vec2 lap = (around.xy - 4.0 * C.xy) / (delta * delta);
  float W = textureLod(uBow, p, 0.0).r;
  float u = C.x, v = C.y;
  v += uDt * (uC2 * lap.x - uK2 * u + uNu * delta * lap.y + uForce * W);
  v = v / (1.0 + uDt * uGamma) + uKick * W;
  u += uDt * v;
  vec2 phi = C.zw + uLock * (2.0 * u * vec2(uPhase.x, -uPhase.y) - C.zw);
  if (!(u * u + v * v < 1e30)) return vec4(0.0);
  return vec4(u, v, phi);`,
};

/** A ball's means (see DRUM_MEAN_FS), from 12 × 12 places on each face, each by the room it has on the ball. */
export const drumMeanSphereFs = (cubeGlsl) => GLSL_HDR + cubeGlsl + `
uniform samplerCube uSkin;
uniform sampler2D uPrev;
uniform float uInvOm2;
uniform vec2 uFresh;
uniform vec3 uKeep;
out vec4 o;
void main() {
  int which = int(gl_FragCoord.x);
  float sum = 0.0, wsum = 0.0;
  vec2 two = vec2(0.0);
  for (int face = 0; face < 6; face++) {
    for (int j = 0; j < 12; j++) {
      for (int i = 0; i < 12; i++) {
        vec3 d = cubeDir(face, (vec2(float(i), float(j)) + 0.5) / 12.0);
        float il = inversesqrt(dot(d, d)), w = il * il * il;
        vec4 s = textureLod(uSkin, d * il, 0.0);` + MEAN_ADD_GLSL.replace(/\n {6}/g, '\n        ') + `
      }
    }
  }` + MEAN_KEEP_GLSL + `
}`;

/** What of a ball's skin is shown (see DRUM_SHOWN_FS). */
export const DRUM_SHOWN_S_SPEC = {
  uniforms: `uniform int uRes;
uniform samplerCube uSkin;
uniform sampler2D uMean;
uniform float uFloor;
uniform float uHold;`,
  evalBody: `  vec4 s = textureLod(uSkin, cubeUnitPre(face, st, invLen), 0.0);` + SHOWN_GLSL + `
  return vec4(clamp((s.x - bob) * gU, -30.0, 30.0), clamp(sw, -30.0, 30.0), 1.0);`,
};

/** A ball's skin into the fluid's ink: four looks half a cell of the skin apart, so its slopes are smooth too. */
export const DRUM_PAINT_S_SPEC = {
  uniforms: `uniform int uRes;
uniform float uSkinRes;
uniform samplerCube uShown;`,
  helpers: INK_GLSL,
  evalBody: `  vec3 p = cubeUnitPre(face, st, invLen);
  vec3 e1, e2;
  faceFrame(face, p, e1, e2);
  float a = 0.5 / uSkinRes;
  vec4 s = 0.25 * (textureLod(uShown, p + a * (e1 + e2), 0.0) + textureLod(uShown, p + a * (e1 - e2), 0.0)
                 + textureLod(uShown, p - a * (e1 + e2), 0.0) + textureLod(uShown, p - a * (e1 - e2), 0.0));
  return drumInk(s, 1.0, 0.0);`,
};

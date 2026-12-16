// Unfold the actual donut. The two duplicated edges of gl3-model's grid
// are the cuts. Its (short, long) coordinates stay attached to the ink.
// As in The Twist of O, straighten the centreline before opening the tube.
// Keep the mesh resident. Only the bend, frame and number of repeats change.
import { SHAPES, TORUS_R, TORUS_r } from './surface-shapes.js';
import { meshOf } from './surface-mesh.js';
import { axesOf, fromAxes, qconj, qmul, qpow } from './turn.js';
import { flatFit } from './euclidean.js';

const TAU = Math.PI * 2;
const mix = (x, y, a) => x + (y - x) * a;
function ease(v) {
  const t = Math.min(1, Math.max(0, v));
  return t*t*(3 - 2*t);
}

// Recover the turn and scale from the same Float32 mesh used at rest.
// Compute them lazily, so the other surfaces never build the donut.
let home;
function closedFrame() {
  if (home) return home;
  const mesh = meshOf(SHAPES.torus);
  const axes = [[1,0,0], [0,1,0], [0,0,1]].map(mesh.place);
  const scale = Math.hypot(...axes[0]);
  const start = qconj(fromAxes(...axes.map(a => a.map(v => v/scale))));
  home = { start, scale };
  return home;
}

// In the straight tube +U travels down -Z and +V along -Y. Turn those
// directions onto the two axes of the actual period, including handedness.
// The shear itself is applied in the sheet, before this rigid turn.
export function rollFrame({ t, tile, cell, zoom, cellScale }, cam, width, height) {
  const [ax, ay, bx, by] = cell.basis;
  const length = Math.hypot(ax, ay), shear = (ax*bx + ay*by)/length;
  const det = ax*by - ay*bx, rise = Math.abs(det)/length;
  const x = ax/length, y = -ay/length, sign = -Math.sign(det);
  const face = fromAxes([0, sign*y, -x], [0, -sign*x, -y], [-sign, 0, 0]);
  const { start, scale } = closedFrame();
  const end = qmul(qconj(cam.q), face);
  const open = ease(2*(1-t)), flat = ease(1-2*t);
  const turn = qmul(qpow(qmul(end, qconj(start)), ease(1-t)), start);
  const {r, u, e} = axesOf(qconj(turn));

  // Back away to keep the growing tube in frame. Then fit the parallelogram,
  // leaving room for the transport strip. At the end one world unit of ink
  // covers exactly as many CSS pixels as it does in the saved Pattern view.
  const bend = 1-open;
  const reach = bend > 0 ? Math.sin(Math.PI*Math.min(0.5, bend))/bend : Math.PI;
  const unit = scale*(TORUS_r + TORUS_R)/(TORUS_r + TORUS_R*reach);
  const fit = 0.78 * Math.min(width/(Math.abs(ax)+Math.abs(bx)), height/(Math.abs(ay)+Math.abs(by)));
  const final = flatFit(width, height, {cellScale}) * zoom;
  const px = fit * Math.pow(final/fit, ease(tile));
  const world = px * 2*cam.dist/(height*cam.P[5]);
  const [a,b,c,d] = cell.inverse;
  // Grow through neighbouring translates. Inverse projection of all four
  // corners covers even a very slanted or long, narrow window.
  const copies = (span) => 1 + Math.max(0, span/px - 1)*ease(tile*1.55);
  return {
    axes: [...r, ...u, ...e],
    bend, curl: 1-flat,
    major: mix(unit*TORUS_R, rise*world/TAU, flat),
    minor: mix(unit*TORUS_r, length*world/TAU, flat),
    shear: shear*world*flat,
    across: copies(Math.abs(a)*width + Math.abs(c)*height),
    along: copies(Math.abs(b)*width + Math.abs(d)*height),
  };
}

// Centre both arcs on their bounding boxes. The difference of cosines is
// written as a product of sines so the last nearly straight frames retain
// precision. The zero-curvature limit is the flat coordinate itself.
export const ROLL_VERTEX = `
uniform mat3 uRollAxes;
uniform vec4 uRoll; // remaining ring and tube turns, their radii
uniform vec3 uLattice; // horizontal shear, extent in each direction
uniform vec3 uRollCenter;
float sinc(float x) { return abs(x) < 0.0001 ? 1.0 : sin(x)/x; }
vec2 arc(float v, float turns, float radius) {
  float d = 6.28318530718 * v, h = d*turns*0.5;
  float edge = 1.57079632679 * sinc(1.57079632679*turns);
  float mid = d*0.5*sinc(h);
  return radius * vec2(turns*(edge*edge - 2.0*mid*mid), d*sinc(2.0*h));
}
void unroll(inout vec2 uv, out vec3 p, out vec3 n) {
  vec2 st = (uv - 0.5)*uLattice.yz;
  uv = st + 0.5;
  vec2 ring = arc(st.y, uRoll.x, uRoll.z), tube = arc(st.x, uRoll.y, uRoll.w);
  vec2 phase = 6.28318530718 * st.yx * uRoll.xy;
  vec2 radial = vec2(cos(phase.x), sin(phase.x));
  p = uRollCenter + uRollAxes * vec3(tube.x*radial - ring, -tube.y - st.y*uLattice.x);
  n = uRollAxes * vec3(cos(phase.y)*radial, -sin(phase.y));
}`;

export function setRollUniforms(gl, uniforms, journey, camera, width, height) {
  if (!journey || journey.t === 1 || !(width && height)) {
    gl.uniform4f(uniforms.uRoll, 1, 1, 0, 0);
    return;
  }
  const f = rollFrame(journey, camera, width, height);
  gl.uniform4f(uniforms.uRoll, f.bend, f.curl, f.major, f.minor);
  gl.uniformMatrix3fv(uniforms.uRollAxes, false, f.axes);
  gl.uniform3f(uniforms.uLattice, f.shear, f.across, f.along);
  gl.uniform3fv(uniforms.uRollCenter, camera.tg);
}

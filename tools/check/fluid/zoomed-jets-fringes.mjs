import { GLSL_HEAD, QUAD_VS } from '../../../src/gl-utils.js';
import { SHADE_FLUID_GLSL } from '../../../src/fluid-shaders-display.js';
import { QUAD_VS as STATS_VS, STATS_FS } from '../../../src/fidelity-math.js';
import { contextOf, pick } from '../../lib/devices.mjs';
import { browser, ok, section } from '../harness.mjs';

// Hub #234. Move an inclined edge by one physical pixel across the GPU's
// 2×2 derivative groups. Its dye is identical after registration. Only the
// production lighting can turn the smooth edge into alternating bright dots.
const ramp = GLSL_HEAD + SHADE_FLUID_GLSL + `
uniform float uShift, uMag, uDark;
out vec4 o;
void main() {
  vec2 p = gl_FragCoord.xy - vec2(32.0 + uShift, 24.0);
  float a = mix(0.05, 0.96, smoothstep(-4.0, 4.0, 0.75 * p.y - 0.5 * p.x));
  vec4 dye = vec4(vec3(0.65, 0.40, 0.24) * a, a);
  o = shadeFluid(dye, uDark, 1.0, 1.0, 1.0, 1.0, uMag);
}`;

function compare([vs, fs, statsVs, statsFs]) {
  const w = 64, h = 48;
  const gl = new OffscreenCanvas(w, h).getContext('webgl2', { antialias: false });
  if (!gl) throw new Error('WebGL2 unavailable');
  function use(vertex, fragment) {
    const program = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    return name => gl.getUniformLocation(program, name);
  }
  gl.disable(gl.DITHER);
  const uniform = use(vs, fs);
  function draw(shift, mag, dyeOnly = 0) {
    gl.uniform1f(uniform('uShift'), shift);
    gl.uniform1f(uniform('uMag'), mag);
    gl.uniform1i(uniform('uDyeOnly'), dyeOnly);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    const rgb = new Uint8Array(w * h * 4);
    gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, rgb);
    return rgb;
  }
  const themes = [1, 0].map(dark => {
    gl.uniform1f(uniform('uDark'), dark);
    const dye = draw(0, 1, 1), dyeNext = draw(1, 1, 1);
    const zoom = draw(0, 1), zoomNext = draw(1, 1);
    const native = draw(0, 0), nativeNext = draw(1, 0);
    let dyeShift = 0, zoomShift = 0, nativeShift = 0, zoomRelief = 0, nativeHighlight = 0;
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 2; x++) for (let c = 0; c < 3; c++) {
      const i = (y * w + x) * 4 + c;
      dyeShift = Math.max(dyeShift, Math.abs(dye[i] - dyeNext[i + 4]));
      zoomShift = Math.max(zoomShift, Math.abs(zoom[i] - zoomNext[i + 4]));
      nativeShift = Math.max(nativeShift, Math.abs(native[i] - nativeNext[i + 4]));
      zoomRelief = Math.max(zoomRelief, Math.abs(zoom[i] - dye[i]), Math.abs(zoomNext[i + 4] - dyeNext[i + 4]));
      nativeHighlight = Math.max(nativeHighlight, native[i] - dye[i]);
    }
    return { dark, dyeShift, zoomShift, nativeShift, zoomRelief, nativeHighlight };
  });

  // The first picture strip in fidelity-gl.js starts at row 260. Keep
  // its RGB samples even when the ridge measurement writes zero alpha.
  const stats = use(statsVs, statsFs), target = gl.createRenderbuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, gl.createFramebuffer());
  gl.bindRenderbuffer(gl.RENDERBUFFER, target);
  gl.renderbufferStorage(gl.RENDERBUFFER, gl.RGBA8, 4, 324);
  gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, target);
  if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error('Incomplete stats target');
  gl.viewport(0, 260, 4, 64);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.uniform1i(stats('uCurr'), 0);
  function strip(phase) {
    gl.uniform4f(stats('uDyeScale'), phase, 260, 0.9, 0.9);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    const bytes = new Uint8Array(4 * 64 * 4);
    gl.readPixels(0, 260, 4, 64, gl.RGBA, gl.UNSIGNED_BYTE, bytes);
    return bytes;
  }
  const scene = new Uint8Array(320 * 320 * 4);
  function pairs(axis, shift) {
    for (let y = 0; y < 320; y++) for (let x = 0; x < 320; x++) {
      const i = 4 * (320 * y + x), p = ((axis === 'x' ? x : y) - shift) & 7;
      const value = p === 2 || p === 3 ? 200 : 72;
      scene[i] = value; scene[i + 1] = value + 16; scene[i + 2] = value - 16; scene[i + 3] = 255;
    }
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 320, 320, 0, gl.RGBA, gl.UNSIGNED_BYTE, scene);
    const plain = strip(-1), measured = strip(axis === 'x' ? -2 : -3);
    const rgbOK = measured.every((v, i) => i % 4 === 3 ? plain[i] === 0 : v === plain[i] && v > 0);
    const alpha = measured.filter((v, i) => i % 4 === 3);
    return { rgbOK, low: Math.min(...alpha), high: Math.max(...alpha) };
  }
  const ridges = ['x', 'y'].map(axis => ({ axis, aligned: pairs(axis, 0), shifted: pairs(axis, 1) }));
  return { themes, ridges };
}

section('Zoomed Jets fringes stay absent when a smooth edge moves one pixel', async () => {
  const context = await browser.newContext(contextOf(pick('pixel-10')[0]));
  try {
    const page = await context.newPage();
    const { themes, ridges } = await page.evaluate(compare, [QUAD_VS, ramp, STATS_VS, STATS_FS]);
    for (const result of themes) {
      const theme = result.dark ? 'dark' : 'light', detail = JSON.stringify(result);
      ok(result.dyeShift <= 1 && result.zoomShift <= 1 && result.zoomRelief <= 1,
        theme + ' magnified edge matches the dye within one level of 255 in both pixel phases', detail);
      ok(result.nativeHighlight >= 10, theme + ' native-scale edge retains a visible highlight', detail);
    }
    for (const { axis, aligned, shifted } of ridges) {
      const detail = JSON.stringify({ aligned, shifted });
      ok(aligned.low >= 127 && aligned.high <= 129 && shifted.high === 0,
        axis + ' bright pairs report their 128-level contrast only on the even pixel grid', detail);
      ok(aligned.rgbOK && shifted.rgbOK, axis + ' ridge checks preserve all 256 RGB samples in both phases', detail);
    }
  } finally {
    await context.close();
  }
});

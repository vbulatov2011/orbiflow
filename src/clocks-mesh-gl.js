// Draw the same projected ladders as clocks-view straight into the shutter's
// source. Uploading a whole 2D canvas forces WebKit to finish all its paths
// synchronously. Here only positions and colours cross that boundary.
import { SCROLLS } from './clocks.js';

const contexts = new WeakMap();
function makeRenderer(gl) {
  const program = gl.createProgram();
  const shader = (type, source) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, source);
    gl.compileShader(s);
    gl.attachShader(program, s);
    gl.deleteShader(s);
  };
  shader(gl.VERTEX_SHADER, `#version 300 es
    layout(location=0) in vec2 p;
    layout(location=1) in vec4 ink;
    layout(location=2) in vec3 rowX;
    layout(location=3) in vec3 rowY;
    uniform vec2 scale;
    out vec4 colour;
    void main() {
      vec3 v = vec3(p, 1.);
      vec2 pixel = vec2(dot(rowX, v), dot(rowY, v));
      gl_Position = vec4(pixel * scale - sign(scale), 0., 1.);
      colour = ink;
    }`);
  shader(gl.FRAGMENT_SHADER, `#version 300 es
    precision highp float;
    in vec4 colour;
    out vec4 result;
    void main() { result = colour; }`);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) { gl.deleteProgram(program); return null; }
  const scale = gl.getUniformLocation(program, 'scale');
  const vao = gl.createVertexArray(), vbo = gl.createBuffer();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
  gl.enableVertexAttribArray(0);
  gl.enableVertexAttribArray(1);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 12, 0);
  gl.vertexAttribPointer(1, 4, gl.UNSIGNED_BYTE, true, 12, 8);
  const transforms = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, transforms);
  for (let i = 0; i < 2; ++i) {
    gl.enableVertexAttribArray(i + 2);
    gl.vertexAttribPointer(i + 2, 3, gl.FLOAT, false, 24, i * 12);
    gl.vertexAttribDivisor(i + 2, 1);
  }
  gl.bindVertexArray(null);
  const identity = new Float32Array([1, 0, 0, 0, 1, 0]);
  const rb = gl.createRenderbuffer(), ms = gl.createFramebuffer();
  let w = 0, h = 0, ready = false, drawn = false;
  const mesh = createClockMesh();
  function prepare(width, height) {
    if (width !== w || height !== h) {
      w = width; h = height; drawn = false;
      gl.bindRenderbuffer(gl.RENDERBUFFER, rb);
      gl.renderbufferStorageMultisample(gl.RENDERBUFFER, 4, gl.RGBA8, w, h);
      gl.bindFramebuffer(gl.FRAMEBUFFER, ms);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, rb);
      ready = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
      gl.bindRenderbuffer(gl.RENDERBUFFER, null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }
    return ready;
  }
  function render(dst, width, height, flip, pr, layout, classes, bg) {
    if (!prepare(width, height)) return false;
    gl.bindFramebuffer(gl.FRAMEBUFFER, ms);
    gl.viewport(0, 0, w, h);
    gl.disable(gl.SCISSOR_TEST);
    gl.clearColor(bg[0] / 255, bg[1] / 255, bg[2] / 255, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(program);
    gl.uniform2f(scale, 2 / pr.W, (flip ? 2 : -2) / pr.H);
    gl.bindVertexArray(vao);
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    // The flat plane has one template per phase. Curved projections
    // and dots are already in screen coordinates, all in one batch.
    const repeat = layout.instances && layout.drawn > 0;
    for (let i = 0; i < (repeat ? classes.length : 1); ++i) {
      if (repeat && !layout.instances[i].length) continue;
      const bytes = mesh.build(layout, classes, pr.dark, repeat ? i : -1);
      const poses = repeat ? new Float32Array(layout.instances[i]) : identity;
      gl.bindBuffer(gl.ARRAY_BUFFER, transforms);
      gl.bufferData(gl.ARRAY_BUFFER, poses, gl.STREAM_DRAW);
      gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
      gl.bufferData(gl.ARRAY_BUFFER, bytes, gl.STREAM_DRAW);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, bytes.byteLength / 12, poses.length / 6);
    }
    gl.disable(gl.BLEND);
    gl.bindVertexArray(null);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, dst);
    gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0]);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    drawn = true;
    return true;
  }
  // A link alone can leave the first draw and multisample resolve cold.
  // Exercise both once on an unused offscreen texture, never on the pane.
  function warm(dst, width, height) {
    if (!dst || !prepare(width, height) || drawn) return false;
    const layout = { items: [[]], flats: [[]], slid: [[]], dotList: [[1, 1, 1, 1]] };
    const classes = [{ ink: [0, 0, 0], part: 1, span: [] }];
    return render(dst, width, height, false, { W: width, H: height }, layout, classes, [0, 0, 0]);
  }
  return { warm, render };
}

function renderer(gl) {
  if (!gl?.createVertexArray) return null;
  if (!contexts.has(gl)) {
    contexts.set(gl, makeRenderer(gl));
    gl.canvas.addEventListener('webglcontextlost', () => contexts.delete(gl), { once: true });
  }
  return contexts.get(gl);
}

export function warmClockMesh(gl, dst, width, height) {
  if (!dst || !(width >= 2 && height >= 2) || gl?.isContextLost?.()) return false;
  return !!renderer(gl)?.warm(dst, width, height);
}

export function drawClockMesh(gl, dst, width, height, flip, pr, layout, classes, bg) {
  return !!bg && !!renderer(gl)?.render(dst, width, height, flip, pr, layout, classes, bg);
}

const pack = (r, g, b, a) => r | (g << 8) | (b << 16) | (Math.round(a * 255) << 24);
const disk = Array.from({ length: 9 }, (_, i) => [Math.cos(i * Math.PI / 8), Math.sin(i * Math.PI / 8)]);

// Reuse the same storage across all the scrolls and frames. A repeated
// vertex joins strips with two zero-area triangles, so there is one draw.
export function createClockMesh() {
  let xy = new Float32Array(49152), rgba = new Uint32Array(xy.buffer), used = 0;
  const vertex = (x, y, c) => {
    if (used === xy.length) {
      const old = rgba;
      xy = new Float32Array(2 * xy.length);
      rgba = new Uint32Array(xy.buffer);
      rgba.set(old);
    }
    xy[used++] = x; xy[used++] = y; rgba[used++] = c;
  };
  const begin = (x, y, c) => {
    if (used) {
      vertex(xy[used - 3], xy[used - 2], rgba[used - 1]);
      vertex(x, y, c);
    }
    vertex(x, y, c);
  };
  function band(p, n, tip, lo, hi, c, back) {
    if (!(hi > lo)) return;
    // Each rung joins points equidistant from the tip. Insert the actual
    // front between two rungs so that filling never advances in steps.
    let start = true;
    for (let k = lo; ; k = Math.min(Math.floor(k) + 1, hi)) {
      const j = Math.floor(k), t = k - j;
      const a = tip + j < n ? tip + j : tip + j - n, b = tip >= j ? tip - j : tip - j + n;
      const u = a + 1 === n ? 0 : a + 1, v = b ? b - 1 : n - 1;
      // The hidden vertices project onto the limb. Connecting consecutive
      // hidden rungs cuts a chord across the front of the globe.
      const hidden = back && back[a] && back[b] && back[u] && back[v];
      if (!start || !hidden) {
        let x = p[2*a], y = p[2*a+1], z = p[2*b], w = p[2*b+1];
        if (t) {
          x += t * (p[2*u] - x); y += t * (p[2*u+1] - y);
          z += t * (p[2*v] - z); w += t * (p[2*v+1] - w);
        }
        if (start) begin(x, y, c); else vertex(x, y, c);
        vertex(z, w, c);
      }
      start = hidden;
      if (k >= hi) break;
    }
  }
  // A centred stroke in CSS pixels. Join the sides at each sample with
  // the normal of its tangent. No stroke goes around the hidden limb.
  function edge(p, n, back, half, c) {
    let open = false;
    for (let i = 0; i <= n; ++i) {
      const j = i === n ? 0 : i, prev = j ? j - 1 : n - 1, next = j + 1 === n ? 0 : j + 1;
      const start = !open;
      if (start && back && back[j] && back[next]) continue;
      const dx = p[2*next] - p[2*prev], dy = p[2*next+1] - p[2*prev+1];
      const d = half / (Math.sqrt(dx*dx + dy*dy) || 1), x = p[2*j], y = p[2*j+1];
      (start ? begin : vertex)(x - dy*d, y + dx*d, c);
      vertex(x + dy*d, y - dx*d, c);
      open = !(back && back[j] && back[next]);
    }
  }
  const own = new Float32Array(2 * SCROLLS[0].n);
  const build = (layout, cls, dark, phase = -1) => {
    used = 0;
    const tint = (a) => dark ? pack(255, 255, 255, a) : pack(20, 30, 45, a);
    const empty = tint(dark ? 0.10 : 0.09), line = tint(dark ? 0.42 : 0.50), fine = tint(dark ? 0.26 : 0.32);
    for (let v = 0; v < cls.length; ++v) {
      if (phase >= 0 && phase !== v) continue;
      const { part, span, ink } = cls[v];
      const r = Math.round(255 * ink[0]), g = Math.round(255 * ink[1]), b = Math.round(255 * ink[2]);
      const fill = pack(r, g, b, 1);
      for (const list of [layout.items[v], layout.flats[v], layout.slid[v]]) for (const it of list) {
        const M = SCROLLS[it.lod], range = span[it.lod];
        const pts = it.pts || own;
        if (it.mat) {
          const m = it.mat;
          for (let j = 0; j < M.n; ++j) {
            const x = M.poly[j][0], y = M.poly[j][1];
            pts[2*j] = m.a*x + m.c*y + m.e; pts[2*j+1] = m.b*x + m.d*y + m.f;
          }
        }
        band(pts, M.n, M.tip, 0, M.rl.length - 1, empty, it.back);
        if (range) band(pts, M.n, M.tip, range[0], range[1], fill, it.back);
        if (!it.limb && it.px < 6) continue;
        const small = !it.limb && it.px < 8;
        edge(pts, M.n, it.back, small ? 0.375 : 0.5, small ? fine : line);
      }
      const dots = layout.dotList[v];
      for (let j = 0; j < dots.length; j += 4) {
        const c = pack(r, g, b, (0.25 + 0.75 * part) * dots[j+3]);
        for (let i = 0; i <= 8; ++i) {
          const x = dots[j] + disk[i][0] * dots[j+2], y = disk[i][1] * dots[j+2];
          (i ? vertex : begin)(x, dots[j+1] + y, c);
          vertex(x, dots[j+1] - y, c);
        }
      }
    }
    return rgba.subarray(0, used);
  };
  return { build };
}

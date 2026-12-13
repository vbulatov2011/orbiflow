// draw-tile-gl.js — the copies of the Draw print's tiles, laid by the graphics chip (draw-tile.js has the geometry
// and the reasons).
//
// The tiles are the layers of one texture, one for each value of "Time + Color", painted by the print's own
// painter on a 2D canvas and handed over once, when the drawing changes. A frame hands over the copies' meshes
// (places on the screen and places in the tile) and nothing else.
//
// A copy is cut a pixel and a half beyond the piece's walls, which are circles of the tile's chart: the distance to
// each is worked out for every pixel from the place in the tile and from how fast that place changes across the
// screen. Where two copies lie on each other the stronger value is kept (the blend is MAX): both show the same
// picture there, so that is either of them, and ink that lets the ground through is not laid twice.
//
// The picture comes out on a canvas of this module's own, which is not in the page: the print draws it into its
// own canvas, or into the pane's for the shutter.

import { TILE_WALLS_MOST, TILE_BAND_PX } from './draw-tile.js';

const VERT = `#version 300 es
layout(location=0) in vec2 aPos;
layout(location=1) in vec3 aUv;
layout(location=2) in float aAlpha;
uniform vec2 uScale;
out vec3 vUv;
out float vA;
void main() {
  vUv = aUv; vA = aAlpha;
  gl_Position = vec4(aPos.x * uScale.x - 1.0, 1.0 - aPos.y * uScale.y, 0.0, 1.0);
}`;

const FRAG = `#version 300 es
precision highp float;
precision highp sampler2DArray;
uniform sampler2DArray uTex;
uniform vec4 uWall[${TILE_WALLS_MOST}];
uniform int uWalls;
uniform float uBand;
uniform float uBias;
in vec3 vUv;
in float vA;
out vec4 o;
void main() {
  vec4 ink = texture(uTex, vUv, uBias);
  vec2 c = vUv.xy * 2.0 - 1.0;
  float r2 = dot(c, c);
  // (beyond the chart's round reach there is nothing of the piece)
  if (r2 > 1.0) discard;
  vec2 dx = dFdx(c), dy = dFdy(c);
  float room = 1.0e9;
  for (int i = 0; i < ${TILE_WALLS_MOST}; i++) {
    if (i >= uWalls) break;
    vec4 w = uWall[i];
    float f = w.x * r2 + w.y * c.x + w.z * c.y + w.w;
    vec2 g = vec2(2.0 * w.x * c.x + w.y, 2.0 * w.x * c.y + w.z);
    // (how fast f changes across the screen: the wall is f / that many pixels away)
    float gs = length(vec2(dot(g, dx), dot(g, dy)));
    room = min(room, f / max(gs, 1.0e-12));
  }
  if (room < -uBand) discard;
  o = ink * vA;
}`;

/**
 * { ok() (whether the chip can be asked: makes the context the first time),
 *   setTiles(cell, layers, paint) (the tiles' pictures: `paint(v, g)` paints the layer v on the 2D context g of a
 *     canvas `cell` px a side, cleared; false where it could not be done),
 *   draw(list, { W, H, pxW, pxH, walls, bias }) (the meshes of the list (draw-tile.js, createTileList) into a canvas
 *     pxW by pxH for a picture W by H css px: the canvas, or null),
 *   lost(), counts() }
 */
export function createTileGl(doc = typeof document !== 'undefined' ? document : null) {
  let cv = null, gl = null, dead = false, tried = false, prog = null, U = null, vao = null, vbo = null, ibo = null;
  let tex = null, texCell = 0, texLayers = 0, vCap = 0, iCap = 0, scratch = null, made = 0, uploads = 0, draws = 0, aniso = null;
  const wallBuf = new Float32Array(4 * TILE_WALLS_MOST);

  function compile(type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    return s;
  }
  function init() {
    prog = gl.createProgram();
    const vs = compile(gl.VERTEX_SHADER, VERT), fs = compile(gl.FRAGMENT_SHADER, FRAG);
    gl.attachShader(prog, vs); gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    gl.deleteShader(vs); gl.deleteShader(fs);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { gl.deleteProgram(prog); prog = null; return false; }
    U = {
      scale: gl.getUniformLocation(prog, 'uScale'), tex: gl.getUniformLocation(prog, 'uTex'), wall: gl.getUniformLocation(prog, 'uWall[0]'),
      walls: gl.getUniformLocation(prog, 'uWalls'), band: gl.getUniformLocation(prog, 'uBand'), bias: gl.getUniformLocation(prog, 'uBias'),
    };
    vao = gl.createVertexArray(); vbo = gl.createBuffer(); ibo = gl.createBuffer();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 24, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 8);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 1, gl.FLOAT, false, 24, 20);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
    gl.bindVertexArray(null);
    vCap = 0; iCap = 0;
    aniso = gl.getExtension('EXT_texture_filter_anisotropic');
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.disable(gl.SCISSOR_TEST);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    return true;
  }
  function ok() {
    if (dead) return false;
    if (gl) return !gl.isContextLost();
    if (tried || !doc) return false;
    tried = true;
    try {
      cv = doc.createElement('canvas');
      cv.width = 2; cv.height = 2;
      gl = cv.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, preserveDrawingBuffer: true });
      if (!gl) { dead = true; return false; }
      cv.addEventListener('webglcontextlost', (e) => { e.preventDefault(); gl = null; prog = null; tex = null; texCell = 0; texLayers = 0; dead = true; });
      cv.addEventListener('webglcontextrestored', () => { dead = false; tried = false; });
      if (!init()) { dead = true; gl = null; return false; }
      made++;
      return true;
    } catch { dead = true; gl = null; return false; }
  }

  function setTiles(cell, layers, paint) {
    if (!ok() || !(cell > 0) || !(layers > 0)) return false;
    if (cell > gl.getParameter(gl.MAX_TEXTURE_SIZE) || layers > gl.getParameter(gl.MAX_ARRAY_TEXTURE_LAYERS)) return false;
    if (!scratch) scratch = doc.createElement('canvas');
    if (scratch.width !== cell || scratch.height !== cell) { scratch.width = cell; scratch.height = cell; }
    const g = scratch.getContext('2d');
    if (!g) return false;
    if (!tex || texCell !== cell || texLayers !== layers) {
      if (tex) gl.deleteTexture(tex);
      tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex);
      gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 1 + Math.floor(Math.log2(cell)), gl.RGBA8, cell, cell, layers);
      gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      if (aniso) gl.texParameterf(gl.TEXTURE_2D_ARRAY, aniso.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(4, gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT) || 1));
      texCell = cell; texLayers = layers;
    } else gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    for (let v = 0; v < layers; v++) {
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
      g.clearRect(0, 0, cell, cell);
      paint(v, g);
      gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, v, cell, cell, 1, gl.RGBA, gl.UNSIGNED_BYTE, scratch);
      uploads++;
    }
    gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, null);
    return !gl.isContextLost() && gl.getError() === gl.NO_ERROR;
  }

  function draw(list, { W, H, pxW, pxH, walls, bias = -0.25, band = TILE_BAND_PX }) {
    if (!ok() || !tex || !(pxW > 0) || !(pxH > 0)) return null;
    if (cv.width !== pxW || cv.height !== pxH) { cv.width = pxW; cv.height = pxH; }
    gl.viewport(0, 0, pxW, pxH);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    draws++;
    if (!(list.ni > 0)) return cv;
    gl.useProgram(prog);
    gl.uniform2f(U.scale, 2 / W, 2 / H);
    const n = walls ? Math.min(TILE_WALLS_MOST, walls.length >> 2) : 0;
    wallBuf.fill(0);
    if (n) wallBuf.set(walls.subarray(0, 4 * n));
    gl.uniform4fv(U.wall, wallBuf);
    gl.uniform1i(U.walls, n);
    // (the band is in pixels of the canvas, which has pxW / W of them to a css pixel)
    gl.uniform1f(U.band, band * (pxW / W));
    gl.uniform1f(U.bias, bias);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex);
    gl.uniform1i(U.tex, 0);
    gl.enable(gl.BLEND);
    gl.blendEquation(gl.MAX);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    const verts = list.verts.subarray(0, 6 * list.nv), idx = list.idx.subarray(0, list.ni);
    if (verts.length > vCap) { vCap = Math.max(verts.length, 2 * vCap); gl.bufferData(gl.ARRAY_BUFFER, 4 * vCap, gl.DYNAMIC_DRAW); }
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, verts);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
    if (idx.length > iCap) { iCap = Math.max(idx.length, 2 * iCap); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, 4 * iCap, gl.DYNAMIC_DRAW); }
    gl.bufferSubData(gl.ELEMENT_ARRAY_BUFFER, 0, idx);
    gl.drawElements(gl.TRIANGLES, list.ni, gl.UNSIGNED_INT, 0);
    gl.bindVertexArray(null);
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, null);
    gl.disable(gl.BLEND);
    return gl.isContextLost() ? null : cv;
  }

  return { ok, setTiles, draw, lost: () => dead, counts: () => ({ made, uploads, draws, cell: texCell, layers: texLayers }) };
}

// gl-tape.mjs — a WebGL2 context that draws nothing and writes down everything it is asked: the GL tape.
//
// A tape is everything an engine sends to the card for one scripted run, in order, one line a call:
//
//   g1|bindFramebuffer(FRAMEBUFFER, fbo7[512x512 RGBA16F])
//   g1|useProgram(prog12:5d0c2a91)
//   g1|uniform2f(uTexel@prog12:5d0c2a91, 0.001953125, 0.001953125)
//   g1|drawArrays(TRIANGLES, 0, 3) => fbo7[512x512 RGBA16F] vp 512x512 prog12:5d0c2a91
//
// Canonical means that two runs which ask the card for the same things write the same bytes: an object is its kind
// and its number in order of creation; a program also carries a hash of its two sources; a uniform its name and
// program; a number its value as the card receives it (a float as a 32-bit float, an integer as an integer, a constant
// by its name); a typed array its length and a hash of its bytes (its values where there are sixteen or fewer); a
// texture and a target their size and format. The tape's digest is the SHA-256 of its lines.
//
// Its use: tools/plan-tape.mjs plays the same cells (tools/lib/tape-cells.mjs) on two trees of src/ and compares the
// tapes call for call. A refactor that only moves a decision leaves every tape as it was.
//
// What the stand-in is not. It is no card: it compiles no GLSL (every shader "compiles", and every uniform a source
// declares counts as active), draws no pixel (readPixels gives zeros), loses a context only when the script says so
// (gl.__tape.lose and restore), and knows no time but the script's (performance.now is the script's clock, and a
// compile, a timer query and a fence answer after a number of the script's milliseconds that the cell names).
// Nothing here is to be claimed of a real card.
//
// It refuses what it does not know: a WebGL2 method that is not in the table below throws when it is called, naming
// itself, and so does a parameter, an extension's use or a media query nobody has taught it. A recorder that shrugs
// records nothing.

import { createHash } from 'node:crypto';
import { GL_CONSTANTS, EXTENSION_CONSTANTS } from './gl-constants.mjs';

export const TAPE_FORMAT = 1;

// ---- numbers, arrays, names ------------------------------------------------------------------------------------------

const F32 = new Float32Array(1);
/** A number as the card receives a float: rounded to 32 bits, written with the nine digits that tell two such apart. */
export function fnum(x) {
  const n = typeof x === 'number' ? x : Number(x);
  if (n !== n) return 'NaN';
  F32[0] = n;
  const v = F32[0];
  if (v === 0) return Object.is(v, -0) ? '-0' : '0';
  if (!Number.isFinite(v)) return v > 0 ? 'Infinity' : '-Infinity';
  if (Number.isInteger(v) && Math.abs(v) < 1e9) return String(v);
  return String(Number(v.toPrecision(9)));
}
/** A number as the card receives an integer (GLint, GLsizei: ToInt32). */
export const inum = (x) => String(x | 0);

/** FNV-1a over bytes, 64 bits in two halves: quick, and only ever a part of a line that SHA-256 then reads. */
export function hashBytes(u8) {
  let h1 = 0x811c9dc5 | 0, h2 = 0x01000193 | 0;
  for (let i = 0; i < u8.length; i++) {
    const b = u8[i];
    h1 = Math.imul(h1 ^ b, 0x01000193);
    h2 = Math.imul((h2 + b) ^ (h1 >>> 13), 0x5bd1e995);
  }
  return ((h1 >>> 0).toString(16).padStart(8, '0') + (h2 >>> 0).toString(16).padStart(8, '0'));
}
const TEXT = new TextEncoder();
export const hashText = (s) => hashBytes(TEXT.encode(String(s)));

const KIND_OF_ARRAY = new Map([
  [Float32Array, 'f32'], [Float64Array, 'f64'], [Int8Array, 'i8'], [Uint8Array, 'u8'], [Uint8ClampedArray, 'u8c'],
  [Int16Array, 'i16'], [Uint16Array, 'u16'], [Int32Array, 'i32'], [Uint32Array, 'u32'],
]);
const SHORT = 16;

/** Floats that go up as 32-bit floats, whatever they were handed in as (an Array, a Float64Array, a Float32Array). */
function asF32(a, off = 0, len = undefined) {
  if (a instanceof Float32Array && !off && len === undefined) return a;
  const n = len === undefined || len === 0 ? a.length - off : len;
  const out = new Float32Array(Math.max(0, n));
  for (let i = 0; i < out.length; i++) out[i] = a[off + i];
  return out;
}
function asI32(a, off = 0, len = undefined) {
  const n = len === undefined || len === 0 ? a.length - off : len;
  const out = new Int32Array(Math.max(0, n));
  for (let i = 0; i < out.length; i++) out[i] = a[off + i];
  return out;
}
const bytesOf = (view) => new Uint8Array(view.buffer, view.byteOffset, view.byteLength);

/** A list of floats on the tape: its values where they are few, its length and a hash of its bytes otherwise. */
export function describeFloats(a, off = 0, len = undefined) {
  if (a == null) return 'null';
  const f = asF32(a, off, len);
  if (f.length <= SHORT) { let s = '['; for (let i = 0; i < f.length; i++) s += (i ? ',' : '') + fnum(f[i]); return s + ']'; }
  return `f32[${f.length}]#${hashBytes(bytesOf(f))}`;
}
export function describeInts(a, off = 0, len = undefined) {
  if (a == null) return 'null';
  const v = asI32(a, off, len);
  if (v.length <= SHORT) return '[' + Array.prototype.join.call(v, ',') + ']';
  return `i32[${v.length}]#${hashBytes(bytesOf(v))}`;
}
/** Any block of data handed to the card: bytes of a view, a buffer, a plain array of numbers, or nothing. */
export function describeData(d, off = 0, len = undefined) {
  if (d == null) return 'null';
  if (typeof d === 'number') return `size:${d | 0}`;
  if (ArrayBuffer.isView(d)) {
    const kind = KIND_OF_ARRAY.get(d.constructor) || (d instanceof DataView ? 'view' : 'data');
    let view = d;
    if (off || len !== undefined) {
      const per = d.BYTES_PER_ELEMENT || 1, n = len === undefined || len === 0 ? d.length - off : len;
      view = new Uint8Array(d.buffer, d.byteOffset + off * per, Math.max(0, n) * per);
      return `${kind}[${n}]#${hashBytes(view)}`;
    }
    if (kind === 'f32' && d.length <= SHORT) return describeFloats(d);
    if ((kind === 'i32' || kind === 'u32' || kind === 'u16' || kind === 'u8' || kind === 'i16') && d.length <= SHORT) return `${kind}[${Array.prototype.join.call(d, ',')}]`;
    return `${kind}[${d.length ?? d.byteLength}]#${hashBytes(bytesOf(view))}`;
  }
  if (d instanceof ArrayBuffer) return `buf[${d.byteLength}]#${hashBytes(new Uint8Array(d))}`;
  if (Array.isArray(d)) return describeFloats(d);
  if (d && typeof d === 'object' && typeof d.__tapeSource === 'function') return d.__tapeSource();
  throw new Error('gl-tape: data of a kind the tape cannot describe: ' + Object.prototype.toString.call(d));
}

// ---- the names of the constants --------------------------------------------------------------------------------------

const NAME_OF = new Map();
for (const [k, v] of Object.entries(GL_CONSTANTS)) if (!NAME_OF.has(v)) NAME_OF.set(v, k);
for (const ext of Object.values(EXTENSION_CONSTANTS)) for (const [k, v] of Object.entries(ext)) if (!NAME_OF.has(v)) NAME_OF.set(v, k);
// (a constant many share is named by what the argument is: a way of drawing, a factor of a blend, a truth)
const MODES = ['POINTS', 'LINES', 'LINE_LOOP', 'LINE_STRIP', 'TRIANGLES', 'TRIANGLE_STRIP', 'TRIANGLE_FAN'];
const G = GL_CONSTANTS;
export function enumName(v) {
  if (typeof v !== 'number') return v === null ? 'null' : v === undefined ? 'undefined' : `?${String(v)}`;
  if (v === 0) return 'NONE';
  if (v === 1) return 'ONE';
  const n = NAME_OF.get(v);
  if (n) return n;
  if (v > G.TEXTURE0 && v < G.TEXTURE0 + 64) return `TEXTURE${v - G.TEXTURE0}`;
  if (v > G.COLOR_ATTACHMENT0 && v < G.COLOR_ATTACHMENT0 + 32) return `COLOR_ATTACHMENT${v - G.COLOR_ATTACHMENT0}`;
  if (v > G.DRAW_BUFFER0 && v < G.DRAW_BUFFER0 + 32) return `DRAW_BUFFER${v - G.DRAW_BUFFER0}`;
  return '0x' + v.toString(16);
}
const modeName = (v) => MODES[v] ?? `?mode${v}`;
const blendName = (v) => (v === 0 ? 'ZERO' : v === 1 ? 'ONE' : enumName(v));
const boolName = (v) => (v ? 'true' : 'false');
function maskName(m) {
  const parts = [];
  if (m & G.COLOR_BUFFER_BIT) parts.push('COLOR');
  if (m & G.DEPTH_BUFFER_BIT) parts.push('DEPTH');
  if (m & G.STENCIL_BUFFER_BIT) parts.push('STENCIL');
  const rest = m & ~(G.COLOR_BUFFER_BIT | G.DEPTH_BUFFER_BIT | G.STENCIL_BUFFER_BIT);
  if (rest) parts.push('0x' + rest.toString(16));
  return parts.join('|') || '0';
}

// ---- formats ---------------------------------------------------------------------------------------------------------

/** Bytes a texel of a sized format takes, and what a context must offer for a target of it to be complete. */
const FORMATS = (() => {
  const t = new Map();
  const add = (name, bytes, needs) => t.set(G[name], { name, bytes, needs });
  for (const [n, b] of [['RGBA8', 4], ['RGB8', 3], ['RG8', 2], ['R8', 1], ['SRGB8_ALPHA8', 4], ['RGB565', 2], ['RGBA4', 2], ['RGB5_A1', 2], ['RGB10_A2', 4],
    ['R8UI', 1], ['R8I', 1], ['R16UI', 2], ['R16I', 2], ['R32UI', 4], ['R32I', 4], ['RG8UI', 2], ['RG8I', 2], ['RG16UI', 4], ['RG16I', 4], ['RG32UI', 8], ['RG32I', 8],
    ['RGBA8UI', 4], ['RGBA8I', 4], ['RGBA16UI', 8], ['RGBA16I', 8], ['RGBA32UI', 16], ['RGBA32I', 16], ['RGB10_A2UI', 4]]) add(n, b, null);
  for (const [n, b] of [['R16F', 2], ['RG16F', 4], ['RGBA16F', 8], ['R11F_G11F_B10F', 4]]) add(n, b, 'half');
  for (const [n, b] of [['R32F', 4], ['RG32F', 8], ['RGBA32F', 16]]) add(n, b, 'float');
  // (never a target's colour in WebGL2, with any extension here: listed so that a texture of them has a name and a size)
  for (const [n, b] of [['RGB16F', 6], ['RGB32F', 12], ['SRGB8', 3], ['RGB9_E5', 4], ['R8_SNORM', 1], ['RG8_SNORM', 2], ['RGB8_SNORM', 3], ['RGBA8_SNORM', 4]]) add(n, b, 'never');
  // (unsized, as WebGL 1 wrote them: a texture made so is renderable as RGBA8 or RGB8 is)
  t.set(G.RGBA, { name: 'RGBA', bytes: 4, needs: null });
  t.set(G.RGB, { name: 'RGB', bytes: 3, needs: null });
  t.set(G.LUMINANCE, { name: 'LUMINANCE', bytes: 1, needs: 'never' });
  t.set(G.ALPHA, { name: 'ALPHA', bytes: 1, needs: 'never' });
  t.set(G.LUMINANCE_ALPHA, { name: 'LUMINANCE_ALPHA', bytes: 2, needs: 'never' });
  for (const n of ['DEPTH_COMPONENT16', 'DEPTH_COMPONENT24', 'DEPTH_COMPONENT32F', 'DEPTH24_STENCIL8', 'DEPTH32F_STENCIL8', 'STENCIL_INDEX8']) t.set(G[n], { name: n, bytes: 4, needs: 'depth' });
  return t;
})();

const UNIFORM_TYPES = {
  float: ['FLOAT', 'f', 1], vec2: ['FLOAT_VEC2', 'f', 2], vec3: ['FLOAT_VEC3', 'f', 3], vec4: ['FLOAT_VEC4', 'f', 4],
  int: ['INT', 'i', 1], ivec2: ['INT_VEC2', 'i', 2], ivec3: ['INT_VEC3', 'i', 3], ivec4: ['INT_VEC4', 'i', 4],
  uint: ['UNSIGNED_INT', 'u', 1], uvec2: ['UNSIGNED_INT_VEC2', 'u', 2], uvec3: ['UNSIGNED_INT_VEC3', 'u', 3], uvec4: ['UNSIGNED_INT_VEC4', 'u', 4],
  bool: ['BOOL', 'b', 1], bvec2: ['BOOL_VEC2', 'b', 2], bvec3: ['BOOL_VEC3', 'b', 3], bvec4: ['BOOL_VEC4', 'b', 4],
  mat2: ['FLOAT_MAT2', 'm', 4], mat3: ['FLOAT_MAT3', 'm', 9], mat4: ['FLOAT_MAT4', 'm', 16],
  mat2x3: ['FLOAT_MAT2x3', 'm', 6], mat2x4: ['FLOAT_MAT2x4', 'm', 8], mat3x2: ['FLOAT_MAT3x2', 'm', 6], mat3x4: ['FLOAT_MAT3x4', 'm', 12], mat4x2: ['FLOAT_MAT4x2', 'm', 8], mat4x3: ['FLOAT_MAT4x3', 'm', 12],
  sampler2D: ['SAMPLER_2D', 's', 1], sampler3D: ['SAMPLER_3D', 's', 1], samplerCube: ['SAMPLER_CUBE', 's', 1], sampler2DArray: ['SAMPLER_2D_ARRAY', 's', 1],
  sampler2DShadow: ['SAMPLER_2D_SHADOW', 's', 1], samplerCubeShadow: ['SAMPLER_CUBE_SHADOW', 's', 1], sampler2DArrayShadow: ['SAMPLER_2D_ARRAY_SHADOW', 's', 1],
  isampler2D: ['INT_SAMPLER_2D', 's', 1], isampler3D: ['INT_SAMPLER_3D', 's', 1], isamplerCube: ['INT_SAMPLER_CUBE', 's', 1], isampler2DArray: ['INT_SAMPLER_2D_ARRAY', 's', 1],
  usampler2D: ['UNSIGNED_INT_SAMPLER_2D', 's', 1], usampler3D: ['UNSIGNED_INT_SAMPLER_3D', 's', 1], usamplerCube: ['UNSIGNED_INT_SAMPLER_CUBE', 's', 1], usampler2DArray: ['UNSIGNED_INT_SAMPLER_2D_ARRAY', 's', 1],
};

/**
 * What a shader's source declares, read as text: the uniforms outside of blocks (name, type, array size), the uniform
 * blocks by name, and a vertex shader's inputs. No preprocessor is run and nothing is optimised away: a uniform that a
 * compiler would drop as unused is active here.
 */
export function readShaderInterface(src) {
  const text = String(src).replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/\/\/[^\n]*/g, ' ');
  const consts = new Map();
  for (const m of text.matchAll(/#define\s+(\w+)\s+(\d+)\b/g)) consts.set(m[1], Number(m[2]));
  for (const m of text.matchAll(/\bconst\s+(?:highp\s+|mediump\s+|lowp\s+)?int\s+(\w+)\s*=\s*(\d+)\s*;/g)) consts.set(m[1], Number(m[2]));
  const sizeOf = (s) => {
    const t = s.trim();
    if (/^\d+$/.test(t)) return Number(t);
    if (consts.has(t)) return consts.get(t);
    throw new Error(`gl-tape: a uniform array's size that is no number and no constant of the shader: [${t}]`);
  };
  const uniforms = [], blocks = [], inputs = [];
  // blocks first, and out of the text, so that their members are not read as uniforms of their own
  const noBlocks = text.replace(/(?:layout\s*\([^)]*\)\s*)?uniform\s+(\w+)\s*\{[^}]*\}\s*(\w+)?\s*(?:\[[^\]]*\])?\s*;/g, (_all, name) => { blocks.push(name); return ' '; });
  let seen = 0;
  for (const m of noBlocks.matchAll(/(?:^|[;{}\n])\s*(?:layout\s*\([^)]*\)\s*)?uniform\s+(?:(?:highp|mediump|lowp)\s+)?(\w+)\s+([^;]+);/g)) {
    seen++;
    const type = m[1];
    if (!UNIFORM_TYPES[type]) throw new Error(`gl-tape: a uniform of a type the stand-in does not know: ${type} (${m[0].trim().slice(0, 80)})`);
    for (const decl of m[2].split(',')) {
      const d = /^\s*(\w+)\s*(?:\[([^\]]*)\])?\s*$/.exec(decl);
      if (!d) throw new Error('gl-tape: a uniform declaration the stand-in cannot read: ' + m[0].trim().slice(0, 120));
      uniforms.push({ name: d[1], type, size: d[2] !== undefined ? sizeOf(d[2]) : 1, isArray: d[2] !== undefined });
    }
  }
  const said = (noBlocks.match(/\buniform\b/g) || []).length;
  if (said !== seen) throw new Error(`gl-tape: ${said} uniform declarations in a shader and ${seen} read: the stand-in's reader has to learn the others`);
  let loc = 0;
  for (const m of text.matchAll(/(?:^|[;{}\n])\s*(?:layout\s*\(\s*location\s*=\s*(\d+)\s*\)\s*)?(?:in|attribute)\s+(?:(?:highp|mediump|lowp)\s+)?(\w+)\s+(\w+)\s*;/g)) {
    const at = m[1] !== undefined ? Number(m[1]) : loc;
    inputs.push({ name: m[3], type: m[2], location: at });
    loc = at + 1;
  }
  return { uniforms, blocks, inputs };
}

// ---- the tape --------------------------------------------------------------------------------------------------------

/**
 * A tape: lines in order, their count and their digest. `keep`: hold the lines (a whole tape is tens of megabytes
 * for a long cell; the digest alone is enough to say "the same").
 */
export function createTape({ keep = false } = {}) {
  const hash = createHash('sha256');
  const lines = keep ? [] : null;
  let count = 0, calls = 0, draws = 0, faults = 0;
  const refusals = [];
  // (the lines go to the hash in blocks: a call to update() for each of half a million lines is what costs)
  let pend = [], pendLen = 0;
  const flush = () => { if (pend.length) { hash.update(pend.join('\n') + '\n'); pend = []; pendLen = 0; } };
  return {
    lines,
    push(line) {
      count++;
      if (lines) lines.push(line);
      pend.push(line); pendLen += line.length;
      if (pendLen > 65536) flush();
    },
    noteCall(isDraw) { calls++; if (isDraw) draws++; },
    noteFault() { faults++; },
    /**
     * What a stand-in would not do (a method it does not know, a query nobody taught it). It throws where it is
     * asked, and an engine may catch that and go on without the part it was making (fluid-gl.js makes its zoom
     * windows, its cusps and its bloom inside a try): so the refusal is also kept here, and the player reads the
     * list when the run is over. A run with a refusal is no tape.
     */
    noteRefusal(msg) { if (refusals.length < 40 && !refusals.includes(msg)) refusals.push(msg); },
    refusals,
    get count() { return count; },
    stats: () => ({ lines: count, calls, draws, faults }),
    digest() { flush(); return hash.copy().digest('hex'); },
  };
}

export function digestOfLines(lines) {
  const h = createHash('sha256');
  if (lines.length) h.update(lines.join('\n') + '\n');
  return h.digest('hex');
}

/**
 * Two tapes, call for call: the first place they part, with the lines before it. `context`: how many lines before;
 * `after`: how many of each tape after. Gives { same, at, text }.
 */
export function diffTapes(a, b, { context = 10, after = 4, nameA = 'base', nameB = 'this' } = {}) {
  const n = Math.min(a.length, b.length);
  let at = 0;
  while (at < n && a[at] === b[at]) at++;
  if (at === n && a.length === b.length) return { same: true, at: -1, text: '' };
  const out = [];
  // (the frame the difference is in: the last mark before it)
  let mark = '';
  for (let i = Math.min(at, n - 1); i >= 0; i--) if (a[i] !== undefined && a[i].startsWith('# ')) { mark = a[i]; break; }
  out.push(`the tapes part at line ${at + 1} (${nameA}: ${a.length} lines, ${nameB}: ${b.length})${mark ? ', after the mark "' + mark + '"' : ''}`);
  for (let i = Math.max(0, at - context); i < at; i++) out.push(`    ${String(i + 1).padStart(7)}  ${a[i]}`);
  for (let i = at; i < Math.min(a.length, at + after); i++) out.push(`  - ${String(i + 1).padStart(7)}  ${a[i]}   (${nameA})`);
  if (at >= a.length) out.push(`  - ${' '.repeat(7)}  (${nameA} ends here)`);
  for (let i = at; i < Math.min(b.length, at + after); i++) out.push(`  + ${String(i + 1).padStart(7)}  ${b[i]}   (${nameB})`);
  if (at >= b.length) out.push(`  + ${' '.repeat(7)}  (${nameB} ends here)`);
  return { same: false, at, text: out.join('\n') };
}

// ---- what a context offers -------------------------------------------------------------------------------------------

/**
 * What a cell says of its card. Everything here is an input of some decision in src/ (the inventories' "capability"
 * sites), so a cell can set each.
 */
export const DEFAULT_CAPS = Object.freeze({
  renderer: 'Apple M3 Max',           // the unmasked renderer string, as WEBGL_debug_renderer_info gives it
  maskedRenderer: 'WebKit WebGL',     // what RENDERER says
  debugRendererInfo: true,            // false: the extension is not there, and only the masked string is read
  maxTextureSize: 16384,
  maxCubeMapTextureSize: 16384,
  maxRenderbufferSize: 16384,
  max3DTextureSize: 2048,
  maxArrayTextureLayers: 2048,
  maxDrawBuffers: 8,
  maxColorAttachments: 8,
  maxTextureImageUnits: 16,
  maxCombinedTextureImageUnits: 32,
  maxVertexAttribs: 16,
  maxVertexUniformVectors: 1024,
  maxFragmentUniformVectors: 1024,
  maxUniformBufferBindings: 24,
  maxUniformBlockSize: 65536,
  maxSamples: 4,
  maxViewportDims: [16384, 16384],
  colorBufferFloat: true,             // EXT_color_buffer_float: targets of 16- and 32-bit floats
  colorBufferHalfFloat: true,         // EXT_color_buffer_half_float: of 16-bit floats (where the other is missing)
  floatLinear: true,                  // OES_texture_float_linear
  floatBlend: true,                   // EXT_float_blend
  anisotropy: 16,                     // EXT_texture_filter_anisotropic's most; 0: the extension is not there
  incompleteFormats: [],              // sized formats (by name) whose targets this card refuses all the same
  maxTileBytes: Infinity,             // the bytes a pixel of all of a target's colours may take together (Apple7, M1: 64)
  parallelCompile: true,              // KHR_parallel_shader_compile
  compileMs: 0,                       // how long after linkProgram a program says it is complete (the script's ms)
  timerQuery: true,                   // EXT_disjoint_timer_query_webgl2
  queryLagMs: 20,                     // how long after endQuery a timer query has its answer
  gpuMs: 2.0,                         // what a timer query answers for a frame (the script may change it: heat)
  fenceLagMs: 0,                      // how long after fenceSync a fence is signalled (the script may change it: a queue)
  disjoint: false,                    // GPU_DISJOINT_EXT
});

const ISSUE = (msg) => { throw new Error('gl-tape: ' + msg); };

/**
 * The recording context. `tape`: where the lines go. `caps`: what the card offers (DEFAULT_CAPS and a cell's own).
 * `clock`: { now() } in the script's milliseconds. `label`: the tape's name for this context (g1, g2 … in order of
 * creation). `canvas`: the element it belongs to. The object returned is a plain object: every constant and every
 * method is a property of its own, so a page's own hooks can wrap a method as on a real context (gpu-monitor.js does).
 */
export function createTapeGL({ tape, caps: capsIn = {}, clock = { now: () => 0 }, label = 'g1', canvas = null, attrs = null }) {
  const caps = { ...DEFAULT_CAPS, ...capsIn };
  const gl = {};
  for (const [k, v] of Object.entries(GL_CONSTANTS)) gl[k] = v;
  const P = label + '|';
  const counts = Object.create(null);
  const make = (k, extra) => { counts[k] = (counts[k] || 0) + 1; return { __k: k, __n: counts[k], __gl: gl, __dead: false, ...extra }; };
  const live = { programs: 0, textures: 0, framebuffers: 0 };

  // ---- state a card keeps and a page may ask back ----
  const st = {
    program: null, vao: null, drawFbo: null, readFbo: null, rbo: null, unit: 0,
    units: Array.from({ length: caps.maxCombinedTextureImageUnits }, () => new Map()),
    buffers: new Map(), indexed: new Map(), viewport: [0, 0, 0, 0], scissor: [0, 0, 0, 0],
    enabled: new Set(), blend: null, clearColor: [0, 0, 0, 0], drawBuffers: null, readBuffer: G.BACK,
    pixelStore: new Map(), activeQuery: new Map(), tf: null, error: G.NO_ERROR,
    canvasBuffers: [G.BACK],
  };
  const fault = (code, why) => { if (st.error === G.NO_ERROR) st.error = code; tape.noteFault(); return ` !${enumName(code)}(${why})`; };

  // ---- how things are named on the tape ----
  const fmtName = (f) => (FORMATS.get(f)?.name) || enumName(f);
  const nameTex = (t) => {
    if (!t) return 'null';
    const lv = t.levels && t.levels[0];
    const dims = lv ? `${lv.w}x${lv.h}${lv.d ? 'x' + lv.d : ''} ${fmtName(lv.fmt)}` : 'unset';
    return `tex${t.__n}[${dims}]`;
  };
  const nameProg = (p) => (!p ? 'null' : `prog${p.__n}:${p.hash || 'unlinked'}`);
  const nameAttachment = (a) => {
    if (!a) return '';
    if (a.rb) return `rb${a.rb.__n}[${a.rb.w}x${a.rb.h} ${fmtName(a.rb.fmt)}]`;
    const lv = a.tex.levels && a.tex.levels[a.level || 0];
    return lv ? `${lv.w}x${lv.h} ${fmtName(lv.fmt)}` : 'unset';
  };
  const nameFbo = (f) => {
    if (!f) return 'screen';
    const cols = [...f.attach.entries()].filter(([k]) => k >= G.COLOR_ATTACHMENT0 && k < G.COLOR_ATTACHMENT0 + 32).sort((a, b) => a[0] - b[0]);
    if (!cols.length) return `fbo${f.__n}[empty]`;
    const first = nameAttachment(cols[0][1]);
    const all = cols.every(([, a]) => nameAttachment(a) === first);
    return `fbo${f.__n}[${all ? first + (cols.length > 1 ? ' x' + cols.length : '') : cols.map(([, a]) => nameAttachment(a)).join(', ')}]`;
  };
  const nameObj = (o) => {
    if (o == null) return 'null';
    if (typeof o !== 'object' || !o.__k) ISSUE('an object the context did not make was handed to it: ' + String(o));
    if (o.__gl !== gl) ISSUE(`an object of another context was handed to ${label}: ${o.__k}${o.__n}`);
    switch (o.__k) {
      case 'tex': return nameTex(o);
      case 'prog': return nameProg(o);
      case 'fbo': return nameFbo(o);
      case 'sh': return `sh${o.__n}:${o.type === G.VERTEX_SHADER ? 'V' : 'F'}${o.hash ? ':' + o.hash : ''}`;
      default: return `${o.__k}${o.__n}`;
    }
  };
  const nameLoc = (l) => {
    if (l == null) return 'null';
    if (!l.__loc) ISSUE('something that is no uniform location was handed in as one');
    return `${l.name}@${nameProg(l.prog)}`;
  };

  // ---- the methods ----
  const rec = (line) => tape.push(P + line);
  const known = new Set();
  /** Define a method: its name, how its arguments are written, and what it does (given the arguments; gives the result, or [result, note]). */
  const def = (name, spec, impl = null, { draw = false, result = null } = {}) => {
    known.add(name);
    const fmts = spec.map((c) => (typeof c === 'function' ? c : ARG[c] || ISSUE('no such argument kind in the table: ' + c)));
    gl[name] = function () {
      let line = name + '(';
      const n = Math.max(fmts.length, arguments.length);
      for (let i = 0; i < n; i++) {
        const f = fmts[i];
        if (!f) ISSUE(`${name} was called with ${arguments.length} arguments and the stand-in knows ${fmts.length}: teach it the overload`);
        if (i >= arguments.length && f.optional) break;
        // (a real context throws a TypeError for a call short of its arguments)
        if (i >= arguments.length) ISSUE(`${name} was called with ${arguments.length} arguments and takes ${fmts.filter((g) => !g.optional).length}`);
        line += (i ? ', ' : '') + f(arguments[i], arguments, i);
      }
      line += ')';
      let out, note = '';
      if (impl) {
        const r = impl.apply(null, arguments);
        if (Array.isArray(r) && r.__note) { out = r[0]; note = r[1]; } else out = r;
      }
      if (result) line += ' -> ' + result(out);
      rec(line + note);
      tape.noteCall(draw);
      return out;
    };
  };
  const noted = (value, note) => { const r = [value, note]; r.__note = true; return r; };
  const opt = (f) => { const g = (v, all, i) => f(v, all, i); g.optional = true; return g; };
  const ARG = {
    e: (v) => enumName(v),
    m: (v) => modeName(v),
    b: (v) => blendName(v),
    B: (v) => boolName(v),
    i: (v) => inum(v),
    f: (v) => fnum(v),
    o: (v) => nameObj(v),
    l: (v) => nameLoc(v),
    s: (v) => JSON.stringify(String(v)),
    k: (v) => maskName(v),
    x: (v) => (v >= G.TEXTURE0 && v < G.TEXTURE0 + 64 ? `TEXTURE${v - G.TEXTURE0}` : enumName(v)),
    F: (v) => describeFloats(v),
    I: (v) => describeInts(v),
    d: (v) => describeData(v),
    E: (v) => (v == null ? 'null' : '[' + Array.prototype.map.call(v, enumName).join(',') + ']'),
    p: (v) => (typeof v === 'number' ? (FORMATS.has(v) || NAME_OF.has(v) && v > 0x100 ? enumName(v) : inum(v)) : fnum(v)),   // texParameteri's value: a constant or a count
    '?i': opt((v) => inum(v)),
    '?e': opt((v) => enumName(v)),
    '?d': opt((v) => describeData(v)),
  };

  // objects
  def('createTexture', [], () => { live.textures++; return make('tex', { levels: [], target: 0, params: new Map() }); }, { result: nameObj });
  def('createFramebuffer', [], () => { live.framebuffers++; return make('fbo', { attach: new Map(), drawBuffers: [G.COLOR_ATTACHMENT0], readBuffer: G.COLOR_ATTACHMENT0 }); }, { result: (o) => `fbo${o.__n}` });
  def('createRenderbuffer', [], () => make('rb', { w: 0, h: 0, fmt: 0 }), { result: nameObj });
  def('createBuffer', [], () => make('buf', { size: 0, usage: 0 }), { result: nameObj });
  def('createVertexArray', [], () => make('vao', { attribs: new Map(), element: null }), { result: nameObj });
  def('createQuery', [], () => make('q', { target: 0, endedAt: null, result: 0, active: false }), { result: nameObj });
  def('createSampler', [], () => make('smp', { params: new Map() }), { result: nameObj });
  def('createTransformFeedback', [], () => make('tf', {}), { result: nameObj });
  def('createProgram', [], () => { live.programs++; return make('prog', { shaders: [], linked: false, linkedAt: 0, hash: '', uniforms: null, blocks: [], inputs: [], locs: new Map(), bindings: new Map(), waited: false }); }, { result: (o) => `prog${o.__n}` });
  def('createShader', ['e'], (type) => make('sh', { type, src: '', hash: '', compiled: false, iface: null }), { result: (o) => `sh${o.__n}` });
  const del = (name, k, also = null) => def(name, ['o'], (o) => { if (o && !o.__dead) { o.__dead = true; if (also) also(o); } });
  del('deleteTexture', 'tex', () => { live.textures--; });
  del('deleteFramebuffer', 'fbo', (o) => { live.framebuffers--; if (st.drawFbo === o) st.drawFbo = null; if (st.readFbo === o) st.readFbo = null; });
  del('deleteRenderbuffer', 'rb');
  del('deleteBuffer', 'buf');
  del('deleteVertexArray', 'vao', (o) => { if (st.vao === o) st.vao = null; });
  del('deleteQuery', 'q');
  del('deleteSampler', 'smp');
  del('deleteTransformFeedback', 'tf');
  del('deleteProgram', 'prog', () => { live.programs--; });
  del('deleteShader', 'sh');
  del('deleteSync', 'sync');
  for (const [name, k] of [['isTexture', 'tex'], ['isFramebuffer', 'fbo'], ['isRenderbuffer', 'rb'], ['isBuffer', 'buf'], ['isVertexArray', 'vao'], ['isQuery', 'q'], ['isSampler', 'smp'], ['isProgram', 'prog'], ['isShader', 'sh'], ['isSync', 'sync'], ['isTransformFeedback', 'tf']]) {
    def(name, ['o'], (o) => !!(o && o.__k === k && !o.__dead && o.__gl === gl), { result: boolName });
  }

  // shaders and programs
  def('shaderSource', [(v) => nameObj(v), (v) => `src[${String(v).length}]#${hashText(v)}`], (s, src) => { s.src = String(src); s.hash = hashText(src).slice(0, 8); s.iface = null; });
  def('compileShader', ['o'], (s) => { s.compiled = true; s.iface = readShaderInterface(s.src); });
  def('getShaderParameter', ['o', 'e'], (s, pname) => {
    if (pname === G.COMPILE_STATUS) return true;
    if (pname === G.SHADER_TYPE) return s.type;
    if (pname === G.DELETE_STATUS) return !!s.__dead;
    return ISSUE('getShaderParameter of ' + enumName(pname));
  }, { result: String });
  def('getShaderInfoLog', ['o'], () => '');
  def('getShaderSource', ['o'], (s) => s.src);
  def('getShaderPrecisionFormat', ['e', 'e'], () => ({ rangeMin: 127, rangeMax: 127, precision: 23 }));
  def('attachShader', ['o', 'o'], (p, s) => { p.shaders.push(s); });
  def('detachShader', ['o', 'o'], (p, s) => { p.shaders = p.shaders.filter((x) => x !== s); });
  def('bindAttribLocation', ['o', 'i', 's'], (p, i, name) => { p.bound = p.bound || new Map(); p.bound.set(name, i); });
  def('transformFeedbackVaryings', ['o', (v) => JSON.stringify(v), 'e']);
  def('linkProgram', ['o'], (p) => {
    const vs = p.shaders.find((s) => s.type === G.VERTEX_SHADER), fs = p.shaders.find((s) => s.type === G.FRAGMENT_SHADER);
    if (!vs || !fs) ISSUE('a program was linked without its two shaders');
    p.hash = hashText(vs.src + '\u0000' + fs.src).slice(0, 8);
    const seen = new Map();
    for (const s of [vs, fs]) {
      const iface = s.iface || readShaderInterface(s.src);
      for (const u of iface.uniforms) if (!seen.has(u.name)) seen.set(u.name, u);
      for (const b of iface.blocks) if (!p.blocks.includes(b)) p.blocks.push(b);
    }
    p.uniforms = [...seen.values()];
    p.inputs = (vs.iface || readShaderInterface(vs.src)).inputs;
    p.locs = new Map();
    p.linked = true;
    p.linkedAt = clock.now();
    p.waited = false;
    return noted(undefined, ` = ${p.hash}`);
  });
  const programDone = (p) => !caps.parallelCompile || p.waited || clock.now() >= p.linkedAt + caps.compileMs;
  def('getProgramParameter', ['o', 'e'], (p, pname) => {
    if (pname === EXTENSION_CONSTANTS.KHR_parallel_shader_compile.COMPLETION_STATUS_KHR) {
      if (!caps.parallelCompile) ISSUE('COMPLETION_STATUS_KHR was asked of a context without KHR_parallel_shader_compile');
      return programDone(p);
    }
    if (pname === G.LINK_STATUS) {
      // (a card that is still at it makes the page wait here: the tape says so, for that wait is a frame's stall)
      if (p.linked && !programDone(p)) { p.waited = true; return noted(true, ' !waited'); }
      return !!p.linked;
    }
    if (pname === G.ACTIVE_UNIFORMS) return p.uniforms ? p.uniforms.length : 0;
    if (pname === G.ACTIVE_ATTRIBUTES) return p.inputs.length;
    if (pname === G.ACTIVE_UNIFORM_BLOCKS) return p.blocks.length;
    if (pname === G.ATTACHED_SHADERS) return p.shaders.length;
    if (pname === G.DELETE_STATUS) return !!p.__dead;
    if (pname === G.VALIDATE_STATUS) return true;
    return ISSUE('getProgramParameter of ' + enumName(pname));
  }, { result: String });
  def('getProgramInfoLog', ['o'], () => '');
  def('validateProgram', ['o']);
  def('getActiveUniform', ['o', 'i'], (p, i) => {
    const u = p.uniforms && p.uniforms[i];
    if (!u) return null;
    return { name: u.isArray ? u.name + '[0]' : u.name, size: u.size, type: G[UNIFORM_TYPES[u.type][0]] };
  }, { result: (r) => (r ? r.name : 'null') });
  def('getActiveAttrib', ['o', 'i'], (p, i) => { const a = p.inputs[i]; return a ? { name: a.name, size: 1, type: G.FLOAT } : null; }, { result: (r) => (r ? r.name : 'null') });
  def('getAttribLocation', ['o', 's'], (p, name) => { const a = p.inputs.find((x) => x.name === name); return a ? (p.bound && p.bound.has(name) ? p.bound.get(name) : a.location) : -1; }, { result: String });
  def('getUniformLocation', ['o', 's'], (p, name) => {
    if (!p.linked) return null;
    const m = /^(\w+)(?:\[(\d+)\])?$/.exec(String(name));
    if (!m) return null;
    const u = p.uniforms.find((x) => x.name === m[1]);
    if (!u) return null;
    const idx = m[2] !== undefined ? Number(m[2]) : 0;
    if (idx >= u.size || (m[2] !== undefined && !u.isArray)) return null;
    const key = idx ? `${u.name}[${idx}]` : u.name;
    if (!p.locs.has(key)) p.locs.set(key, { __loc: true, prog: p, name: key, u, idx });
    return p.locs.get(key);
  }, { result: (l) => (l ? 'loc' : 'null') });
  def('getUniformBlockIndex', ['o', 's'], (p, name) => { const i = p.blocks.indexOf(String(name)); return i < 0 ? G.INVALID_INDEX : i; }, { result: (i) => (i === G.INVALID_INDEX ? 'INVALID_INDEX' : String(i)) });
  def('uniformBlockBinding', ['o', 'i', 'i'], (p, i, b) => { p.bindings.set(i, b); });
  def('getActiveUniformBlockName', ['o', 'i'], (p, i) => p.blocks[i] ?? null);
  def('getFragDataLocation', ['o', 's'], () => 0, { result: String });
  def('useProgram', ['o'], (p) => {
    st.program = p || null;
    if (p && !p.linked) return noted(undefined, fault(G.INVALID_OPERATION, 'not linked'));
    return undefined;
  });

  // uniforms: the value as the card takes it, and whether the card would take it at all
  const checkLoc = (l, cls, comps) => {
    if (l == null) return '';
    if (l.prog !== st.program) return fault(G.INVALID_OPERATION, 'a location of ' + nameProg(l.prog) + ' while ' + nameProg(st.program) + ' is in use');
    const [, kind, n] = UNIFORM_TYPES[l.u.type];
    const fits = kind === 'b' ? (cls === 'f' || cls === 'i' || cls === 'u') : kind === 's' ? cls === 'i' : kind === cls;
    if (!fits) return fault(G.INVALID_OPERATION, `${l.u.type} set as ${cls}`);
    if (comps !== n) return fault(G.INVALID_OPERATION, `${l.u.type} set with ${comps}`);
    return '';
  };
  for (let n = 1; n <= 4; n++) {
    for (const [suffix, cls, one] of [['f', 'f', 'f'], ['i', 'i', 'i'], ['ui', 'u', 'i']]) {
      def(`uniform${n}${suffix}`, ['l', ...Array(n).fill(one)], (l) => noted(undefined, checkLoc(l, cls, n)));
      const arr = cls === 'f' ? describeFloats : describeInts;
      def(`uniform${n}${suffix}v`, ['l', (v, all) => arr(v, all[2] || 0, all[3]), '?i', '?i'], (l, v, off = 0, len = undefined) => {
        if (l == null) return undefined;
        const count = (len === undefined || len === 0 ? v.length - off : len) / n;
        // (more elements than the array holds are no error: the card leaves the rest out, OpenGL ES 3.0, 2.12.6)
        let note = checkLoc(l, cls, n);
        if (!note && (!Number.isInteger(count) || count < 1 || (count > 1 && !l.u.isArray))) note = fault(G.INVALID_OPERATION, `${count} elements for ${l.u.type}${l.u.isArray ? '[' + l.u.size + ']' : ''}`);
        return noted(undefined, note);
      });
    }
  }
  for (const [name, comps] of [['2', 4], ['3', 9], ['4', 16], ['2x3', 6], ['2x4', 8], ['3x2', 6], ['3x4', 12], ['4x2', 8], ['4x3', 12]]) {
    def(`uniformMatrix${name}fv`, ['l', 'B', (v, all) => describeFloats(v, all[3] || 0, all[4]), '?i', '?i'], (l, transpose, v, off = 0, len = undefined) => {
      if (l == null) return undefined;
      const count = (len === undefined || len === 0 ? v.length - off : len) / comps;
      let note = checkLoc(l, 'm', comps);
      if (!note && (!Number.isInteger(count) || count < 1 || (count > 1 && !l.u.isArray))) note = fault(G.INVALID_OPERATION, `${count} matrices for ${l.u.type}${l.u.isArray ? '[' + l.u.size + ']' : ''}`);
      return noted(undefined, note);
    });
  }
  def('getUniform', ['o', 'l'], () => ISSUE('getUniform: the stand-in keeps no uniform values'));

  // buffers and vertex arrays
  def('bindBuffer', ['e', 'o'], (target, b) => { if (target === G.ELEMENT_ARRAY_BUFFER && st.vao) st.vao.element = b || null; st.buffers.set(target, b || null); });
  def('bindBufferBase', ['e', 'i', 'o'], (target, i, b) => { st.indexed.set(target + ':' + i, b || null); st.buffers.set(target, b || null); });
  def('bindBufferRange', ['e', 'i', 'o', 'i', 'i'], (target, i, b) => { st.indexed.set(target + ':' + i, b || null); st.buffers.set(target, b || null); });
  def('bufferData', ['e', (v, all) => describeData(v, all[3] || 0, all[4]), 'e', '?i', '?i'], (target, d) => {
    const b = st.buffers.get(target);
    if (!b) return noted(undefined, fault(G.INVALID_OPERATION, 'no buffer bound'));
    b.size = typeof d === 'number' ? d : (d ? d.byteLength : 0);
    return undefined;
  });
  def('bufferSubData', ['e', 'i', (v, all) => describeData(v, all[3] || 0, all[4]), '?i', '?i'], (target, off, d) => {
    const b = st.buffers.get(target);
    if (!b) return noted(undefined, fault(G.INVALID_OPERATION, 'no buffer bound'));
    const len = d ? d.byteLength : 0;
    return off + len > b.size ? noted(undefined, fault(G.INVALID_VALUE, `${off}+${len} past ${b.size}`)) : undefined;
  });
  def('getBufferSubData', ['e', 'i', (v) => `into ${KIND_OF_ARRAY.get(v.constructor) || 'view'}[${v.length ?? v.byteLength}]`, '?i', '?i'], (_t, _o, dst) => { if (dst && dst.fill) dst.fill(0); });
  def('copyBufferSubData', ['e', 'e', 'i', 'i', 'i']);
  def('getBufferParameter', ['e', 'e'], (target, pname) => { const b = st.buffers.get(target); return pname === G.BUFFER_SIZE ? (b ? b.size : 0) : pname === G.BUFFER_USAGE ? G.STATIC_DRAW : ISSUE('getBufferParameter of ' + enumName(pname)); }, { result: String });
  def('bindVertexArray', ['o'], (v) => { st.vao = v || null; });
  def('enableVertexAttribArray', ['i']);
  def('disableVertexAttribArray', ['i']);
  def('vertexAttribPointer', ['i', 'i', 'e', 'B', 'i', 'i']);
  def('vertexAttribIPointer', ['i', 'i', 'e', 'i', 'i']);
  def('vertexAttribDivisor', ['i', 'i']);
  for (let n = 1; n <= 4; n++) { def(`vertexAttrib${n}f`, ['i', ...Array(n).fill('f')]); def(`vertexAttrib${n}fv`, ['i', 'F']); }
  def('vertexAttribI4i', ['i', 'i', 'i', 'i', 'i']);
  def('vertexAttribI4ui', ['i', 'i', 'i', 'i', 'i']);

  // textures
  const boundTex = (target) => {
    const slot = target >= G.TEXTURE_CUBE_MAP_POSITIVE_X && target <= G.TEXTURE_CUBE_MAP_NEGATIVE_Z ? G.TEXTURE_CUBE_MAP : target;
    return st.units[st.unit].get(slot) || null;
  };
  def('activeTexture', ['x'], (u) => {
    const i = u - G.TEXTURE0;
    if (!(i >= 0 && i < st.units.length)) return noted(undefined, fault(G.INVALID_ENUM, 'unit ' + i));
    st.unit = i;
    return undefined;
  });
  def('bindTexture', ['e', 'o'], (target, t) => {
    if (t && t.target && t.target !== target) return noted(undefined, fault(G.INVALID_OPERATION, 'bound once as ' + enumName(t.target)));
    if (t) t.target = target;
    st.units[st.unit].set(target, t || null);
    return undefined;
  });
  def('texParameteri', ['e', 'e', 'p'], (target, pname, v) => { const t = boundTex(target); if (!t) return noted(undefined, fault(G.INVALID_OPERATION, 'no texture bound')); t.params.set(pname, v); return undefined; });
  def('texParameterf', ['e', 'e', 'f'], (target, pname, v) => { const t = boundTex(target); if (!t) return noted(undefined, fault(G.INVALID_OPERATION, 'no texture bound')); t.params.set(pname, v); return undefined; });
  def('getTexParameter', ['e', 'e'], (target, pname) => { const t = boundTex(target); return t && t.params.has(pname) ? t.params.get(pname) : null; }, { result: String });
  const setLevel = (target, level, fmt, w, h, d = 0) => {
    const t = boundTex(target);
    if (!t) return fault(G.INVALID_OPERATION, 'no texture bound');
    if (t.immutable) return fault(G.INVALID_OPERATION, 'storage is immutable');
    const most = target === G.TEXTURE_2D || target === G.TEXTURE_2D_ARRAY ? caps.maxTextureSize : target === G.TEXTURE_3D ? caps.max3DTextureSize : caps.maxCubeMapTextureSize;
    if (w > most || h > most) return fault(G.INVALID_VALUE, `${w}x${h} over ${most}`);
    t.levels[level] = { w: w | 0, h: h | 0, d: d | 0, fmt };
    return '';
  };
  const describeSource = (v) => {
    if (v == null) return 'null';
    if (typeof v === 'number') return 'offset:' + (v | 0);
    return describeData(v);
  };
  // texImage2D(target, level, internalformat, width, height, border, format, type, pixels[, srcOffset])
  // texImage2D(target, level, internalformat, format, type, source)
  known.add('texImage2D');
  gl.texImage2D = function (target, level, internal, a, b, c, d, e, f, g) {
    let note, line;
    if (arguments.length <= 6) {
      const src = c;
      const w = src && (src.width ?? src.videoWidth) | 0, h = src && (src.height ?? src.videoHeight) | 0;
      note = setLevel(target, level, internal, w, h);
      line = `texImage2D(${enumName(target)}, ${inum(level)}, ${fmtName(internal)}, ${enumName(a)}, ${enumName(b)}, ${describeSource(src)})`;
    } else {
      note = setLevel(target, level, internal, a, b);
      line = `texImage2D(${enumName(target)}, ${inum(level)}, ${fmtName(internal)}, ${inum(a)}, ${inum(b)}, ${inum(c)}, ${enumName(d)}, ${enumName(e)}, ${describeSource(f)}${g ? ', ' + inum(g) : ''})`;
    }
    rec(line + note);
    tape.noteCall(false);
  };
  known.add('texSubImage2D');
  gl.texSubImage2D = function (target, level, x, y, a, b, c, d, e, f) {
    const t = boundTex(target);
    let note = t ? '' : fault(G.INVALID_OPERATION, 'no texture bound'), line;
    if (arguments.length <= 7) line = `texSubImage2D(${enumName(target)}, ${inum(level)}, ${inum(x)}, ${inum(y)}, ${enumName(a)}, ${enumName(b)}, ${describeSource(c)})`;
    else {
      const lv = t && t.levels[level];
      if (!note && (!lv || x + a > lv.w || y + b > lv.h)) note = fault(G.INVALID_VALUE, 'outside the level');
      line = `texSubImage2D(${enumName(target)}, ${inum(level)}, ${inum(x)}, ${inum(y)}, ${inum(a)}, ${inum(b)}, ${enumName(c)}, ${enumName(d)}, ${describeSource(e)}${f ? ', ' + inum(f) : ''})`;
    }
    rec(line + note);
    tape.noteCall(false);
  };
  known.add('texImage3D');
  gl.texImage3D = function (target, level, internal, w, h, d, border, format, type, src, off) {
    const note = setLevel(target, level, internal, w, h, d);
    rec(`texImage3D(${enumName(target)}, ${inum(level)}, ${fmtName(internal)}, ${inum(w)}, ${inum(h)}, ${inum(d)}, ${inum(border)}, ${enumName(format)}, ${enumName(type)}, ${describeSource(src)}${off ? ', ' + inum(off) : ''})` + note);
    tape.noteCall(false);
  };
  known.add('texSubImage3D');
  gl.texSubImage3D = function (target, level, x, y, z, w, h, d, format, type, src, off) {
    rec(`texSubImage3D(${enumName(target)}, ${inum(level)}, ${inum(x)}, ${inum(y)}, ${inum(z)}, ${inum(w)}, ${inum(h)}, ${inum(d)}, ${enumName(format)}, ${enumName(type)}, ${describeSource(src)}${off ? ', ' + inum(off) : ''})` + (boundTex(target) ? '' : fault(G.INVALID_OPERATION, 'no texture bound')));
    tape.noteCall(false);
  };
  def('texStorage2D', ['e', 'i', (v) => fmtName(v), 'i', 'i'], (target, levels, fmt, w, h) => {
    const t = boundTex(target);
    if (!t) return noted(undefined, fault(G.INVALID_OPERATION, 'no texture bound'));
    if (t.immutable) return noted(undefined, fault(G.INVALID_OPERATION, 'storage is immutable'));
    for (let i = 0; i < levels; i++) t.levels[i] = { w: Math.max(1, w >> i), h: Math.max(1, h >> i), d: 0, fmt };
    t.immutable = true;
    return undefined;
  });
  def('texStorage3D', ['e', 'i', (v) => fmtName(v), 'i', 'i', 'i'], (target, levels, fmt, w, h, d) => {
    const t = boundTex(target);
    if (!t) return noted(undefined, fault(G.INVALID_OPERATION, 'no texture bound'));
    for (let i = 0; i < levels; i++) t.levels[i] = { w: Math.max(1, w >> i), h: Math.max(1, h >> i), d, fmt };
    t.immutable = true;
    return undefined;
  });
  def('generateMipmap', ['e'], (target) => {
    const t = boundTex(target), l0 = t && t.levels[0];
    if (!l0) return noted(undefined, fault(G.INVALID_OPERATION, 'no level 0'));
    for (let i = 1, w = l0.w, h = l0.h; w > 1 || h > 1; i++) { w = Math.max(1, w >> 1); h = Math.max(1, h >> 1); t.levels[i] = { w, h, d: l0.d, fmt: l0.fmt }; }
    return undefined;
  });
  def('copyTexImage2D', ['e', 'i', (v) => fmtName(v), 'i', 'i', 'i', 'i', 'i'], (target, level, fmt, _x, _y, w, h) => noted(undefined, setLevel(target, level, fmt, w, h)));
  def('copyTexSubImage2D', ['e', 'i', 'i', 'i', 'i', 'i', 'i', 'i']);
  def('pixelStorei', ['e', (v) => (typeof v === 'boolean' ? boolName(v) : v > 0x100 ? enumName(v) : inum(v))], (pname, v) => { st.pixelStore.set(pname, v); });
  def('bindSampler', ['i', 'o']);
  def('samplerParameteri', ['o', 'e', 'p']);
  def('samplerParameterf', ['o', 'e', 'f']);

  // targets
  const bindFbo = (target, f) => {
    if (target === G.FRAMEBUFFER || target === G.DRAW_FRAMEBUFFER) st.drawFbo = f || null;
    if (target === G.FRAMEBUFFER || target === G.READ_FRAMEBUFFER) st.readFbo = f || null;
  };
  def('bindFramebuffer', ['e', 'o'], bindFbo);
  const fboOf = (target) => (target === G.READ_FRAMEBUFFER ? st.readFbo : st.drawFbo);
  const attachTo = (target, attachment, what) => {
    const f = fboOf(target);
    if (!f) return fault(G.INVALID_OPERATION, 'the screen has no attachments');
    const points = attachment === G.DEPTH_STENCIL_ATTACHMENT ? [G.DEPTH_ATTACHMENT, G.STENCIL_ATTACHMENT] : [attachment];
    for (const p of points) { if (what) f.attach.set(p, what); else f.attach.delete(p); }
    return '';
  };
  def('framebufferTexture2D', ['e', 'e', 'e', 'o', 'i'], (target, attachment, _texTarget, t, level) => noted(undefined, attachTo(target, attachment, t ? { tex: t, level, face: _texTarget } : null)));
  def('framebufferTextureLayer', ['e', 'e', 'o', 'i', 'i'], (target, attachment, t, level, layer) => noted(undefined, attachTo(target, attachment, t ? { tex: t, level, layer } : null)));
  def('framebufferRenderbuffer', ['e', 'e', 'e', 'o'], (target, attachment, _rbTarget, rb) => noted(undefined, attachTo(target, attachment, rb ? { rb } : null)));
  def('bindRenderbuffer', ['e', 'o'], (_t, rb) => { st.rbo = rb || null; });
  def('renderbufferStorage', ['e', (v) => fmtName(v), 'i', 'i'], (_t, fmt, w, h) => { if (st.rbo) Object.assign(st.rbo, { fmt, w, h }); });
  def('renderbufferStorageMultisample', ['e', 'i', (v) => fmtName(v), 'i', 'i'], (_t, _s, fmt, w, h) => { if (st.rbo) Object.assign(st.rbo, { fmt, w, h }); });
  const completeness = (f) => {
    if (!f) return G.FRAMEBUFFER_COMPLETE;
    if (!f.attach.size) return G.FRAMEBUFFER_INCOMPLETE_MISSING_ATTACHMENT;
    let bytes = 0, w = -1, h = -1;
    for (const [point, a] of f.attach) {
      const lv = a.rb ? a.rb : (a.tex.levels && a.tex.levels[a.level || 0]);
      if (!lv || !(lv.w > 0) || !(lv.h > 0)) return G.FRAMEBUFFER_INCOMPLETE_ATTACHMENT;
      const info = FORMATS.get(lv.fmt);
      if (!info) ISSUE('a target of a format the stand-in has no row for: ' + enumName(lv.fmt));
      const colour = point >= G.COLOR_ATTACHMENT0 && point < G.COLOR_ATTACHMENT0 + 32;
      if (colour) {
        if (point - G.COLOR_ATTACHMENT0 >= caps.maxColorAttachments) return G.FRAMEBUFFER_UNSUPPORTED;
        if (info.needs === 'never' || info.needs === 'depth') return G.FRAMEBUFFER_INCOMPLETE_ATTACHMENT;
        if (info.needs === 'float' && !caps.colorBufferFloat) return G.FRAMEBUFFER_INCOMPLETE_ATTACHMENT;
        if (info.needs === 'half' && !caps.colorBufferFloat && !caps.colorBufferHalfFloat) return G.FRAMEBUFFER_INCOMPLETE_ATTACHMENT;
        if (caps.incompleteFormats.includes(info.name)) return G.FRAMEBUFFER_UNSUPPORTED;
        bytes += info.bytes;
      } else if (info.needs !== 'depth') return G.FRAMEBUFFER_INCOMPLETE_ATTACHMENT;
      if (w < 0) { w = lv.w; h = lv.h; }
    }
    if (bytes > caps.maxTileBytes) return G.FRAMEBUFFER_UNSUPPORTED;
    return G.FRAMEBUFFER_COMPLETE;
  };
  def('checkFramebufferStatus', ['e'], (target) => completeness(fboOf(target)), { result: enumName });
  def('drawBuffers', ['E'], (bufs) => {
    if (st.drawFbo) st.drawFbo.drawBuffers = Array.from(bufs); else st.canvasBuffers = Array.from(bufs);
    return bufs.length > caps.maxDrawBuffers ? noted(undefined, fault(G.INVALID_VALUE, `${bufs.length} over ${caps.maxDrawBuffers}`)) : undefined;
  });
  def('readBuffer', ['e'], (b) => { if (st.readFbo) st.readFbo.readBuffer = b; else st.readBuffer = b; });
  def('blitFramebuffer', ['i', 'i', 'i', 'i', 'i', 'i', 'i', 'i', 'k', 'e'], () => noted(undefined, ` ${nameFbo(st.readFbo)} => ${nameFbo(st.drawFbo)}`));
  def('invalidateFramebuffer', ['e', 'E']);
  def('invalidateSubFramebuffer', ['e', 'E', 'i', 'i', 'i', 'i']);
  def('getFramebufferAttachmentParameter', ['e', 'e', 'e'], (target, attachment, pname) => {
    const f = fboOf(target), a = f && f.attach.get(attachment);
    if (pname === G.FRAMEBUFFER_ATTACHMENT_OBJECT_TYPE) return a ? (a.rb ? G.RENDERBUFFER : G.TEXTURE) : G.NONE;
    if (pname === G.FRAMEBUFFER_ATTACHMENT_OBJECT_NAME) return a ? (a.rb || a.tex) : null;
    return ISSUE('getFramebufferAttachmentParameter of ' + enumName(pname));
  });

  // state
  def('viewport', ['i', 'i', 'i', 'i'], (x, y, w, h) => { st.viewport = [x | 0, y | 0, w | 0, h | 0]; });
  def('scissor', ['i', 'i', 'i', 'i'], (x, y, w, h) => { st.scissor = [x | 0, y | 0, w | 0, h | 0]; });
  def('enable', ['e'], (cap) => { st.enabled.add(cap); });
  def('disable', ['e'], (cap) => { st.enabled.delete(cap); });
  def('isEnabled', ['e'], (cap) => st.enabled.has(cap), { result: boolName });
  def('blendFunc', ['b', 'b']);
  def('blendFuncSeparate', ['b', 'b', 'b', 'b']);
  def('blendEquation', ['e']);
  def('blendEquationSeparate', ['e', 'e']);
  def('blendColor', ['f', 'f', 'f', 'f']);
  def('colorMask', ['B', 'B', 'B', 'B']);
  def('depthMask', ['B']);
  def('depthFunc', ['e']);
  def('depthRange', ['f', 'f']);
  def('clearDepth', ['f']);
  def('clearStencil', ['i']);
  def('stencilFunc', ['e', 'i', 'i']);
  def('stencilFuncSeparate', ['e', 'e', 'i', 'i']);
  def('stencilMask', ['i']);
  def('stencilMaskSeparate', ['e', 'i']);
  def('stencilOp', ['e', 'e', 'e']);
  def('stencilOpSeparate', ['e', 'e', 'e', 'e']);
  def('cullFace', ['e']);
  def('frontFace', ['e']);
  def('lineWidth', ['f']);
  def('polygonOffset', ['f', 'f']);
  def('sampleCoverage', ['f', 'B']);
  def('hint', ['e', 'e']);
  def('clearColor', ['f', 'f', 'f', 'f'], (r, g, b, a) => { st.clearColor = [r, g, b, a]; });

  // drawing: each draw says where it lands and through what, so that a line of the tape can be read alone
  const where = () => {
    const f = st.drawFbo;
    const target = f ? nameFbo(f) : `screen[${canvas ? canvas.width + 'x' + canvas.height : '?'}]`;
    const bufs = f ? f.drawBuffers : st.canvasBuffers;
    const n = bufs.filter((b) => b !== G.NONE).length;
    let note = ` => ${target}${f && n !== 1 ? ' bufs ' + n : ''} vp ${st.viewport[2]}x${st.viewport[3]}${st.viewport[0] || st.viewport[1] ? '+' + st.viewport[0] + '+' + st.viewport[1] : ''}`;
    if (st.enabled.has(G.SCISSOR_TEST)) note += ` scissor ${st.scissor.join(',')}`;
    if (st.enabled.has(G.BLEND)) note += ' blend';
    return note;
  };
  const drawNote = () => {
    let note = where() + ' ' + nameProg(st.program);
    if (!st.program) note += fault(G.INVALID_OPERATION, 'no program');
    else if (st.drawFbo && completeness(st.drawFbo) !== G.FRAMEBUFFER_COMPLETE) note += fault(G.INVALID_FRAMEBUFFER_OPERATION, enumName(completeness(st.drawFbo)));
    return note;
  };
  def('drawArrays', ['m', 'i', 'i'], () => noted(undefined, drawNote()), { draw: true });
  def('drawArraysInstanced', ['m', 'i', 'i', 'i'], () => noted(undefined, drawNote()), { draw: true });
  def('drawElements', ['m', 'i', 'e', 'i'], () => noted(undefined, drawNote()), { draw: true });
  def('drawElementsInstanced', ['m', 'i', 'e', 'i', 'i'], () => noted(undefined, drawNote()), { draw: true });
  def('drawRangeElements', ['m', 'i', 'i', 'i', 'e', 'i'], () => noted(undefined, drawNote()), { draw: true });
  def('clear', ['k'], () => noted(undefined, where()));
  def('clearBufferfv', ['e', 'i', 'F', '?i'], () => noted(undefined, where()));
  def('clearBufferiv', ['e', 'i', 'I', '?i'], () => noted(undefined, where()));
  def('clearBufferuiv', ['e', 'i', 'I', '?i'], () => noted(undefined, where()));
  def('clearBufferfi', ['e', 'i', 'f', 'i'], () => noted(undefined, where()));
  def('flush', []);
  def('finish', []);
  def('beginTransformFeedback', ['m']);
  def('endTransformFeedback', []);
  def('bindTransformFeedback', ['e', 'o']);

  // reading back: nothing was drawn, so what comes back is zeros; that a page reads at all is on the tape
  known.add('readPixels');
  gl.readPixels = function (x, y, w, h, format, type, dst, off) {
    const into = dst == null ? 'null' : typeof dst === 'number' ? `pbo+${dst | 0}` : `${KIND_OF_ARRAY.get(dst.constructor) || 'view'}[${dst.length ?? dst.byteLength}]`;
    if (dst && typeof dst === 'object' && typeof dst.fill === 'function') dst.fill(0);
    rec(`readPixels(${inum(x)}, ${inum(y)}, ${inum(w)}, ${inum(h)}, ${enumName(format)}, ${enumName(type)}, ${into}${off ? ', ' + inum(off) : ''}) <= ${nameFbo(st.readFbo)}`);
    tape.noteCall(false);
  };

  // timer queries (EXT_disjoint_timer_query_webgl2) and fences: they answer by the script's clock
  const TQ = EXTENSION_CONSTANTS.EXT_disjoint_timer_query_webgl2;
  def('beginQuery', ['e', 'o'], (target, q) => {
    if (target === TQ.TIME_ELAPSED_EXT && !caps.timerQuery) ISSUE('a timer query was begun on a context without EXT_disjoint_timer_query_webgl2');
    if (st.activeQuery.get(target)) return noted(undefined, fault(G.INVALID_OPERATION, 'a query is active'));
    q.target = target; q.active = true; q.endedAt = null;
    st.activeQuery.set(target, q);
    return undefined;
  });
  def('endQuery', ['e'], (target) => {
    const q = st.activeQuery.get(target);
    if (!q) return noted(undefined, fault(G.INVALID_OPERATION, 'no query is active'));
    q.active = false; q.endedAt = clock.now(); q.result = Math.round(caps.gpuMs * 1e6);
    st.activeQuery.delete(target);
    return undefined;
  });
  def('getQuery', ['e', 'e'], (target) => st.activeQuery.get(target) || null, { result: nameObj });
  def('getQueryParameter', ['o', 'e'], (q, pname) => {
    const ready = q.endedAt !== null && clock.now() >= q.endedAt + caps.queryLagMs;
    if (pname === G.QUERY_RESULT_AVAILABLE) return ready;
    if (pname === G.QUERY_RESULT) return ready ? q.result : noted(0, fault(G.INVALID_OPERATION, 'no result yet'));
    return ISSUE('getQueryParameter of ' + enumName(pname));
  }, { result: String });
  def('fenceSync', ['e', 'i'], () => make('sync', { at: clock.now(), signalAt: clock.now() + caps.fenceLagMs }), { result: nameObj });
  def('clientWaitSync', ['o', 'i', 'i'], (s) => (s.__dead ? G.WAIT_FAILED : clock.now() >= s.signalAt ? G.ALREADY_SIGNALED : G.TIMEOUT_EXPIRED), { result: enumName });
  def('getSyncParameter', ['o', 'e'], (s, pname) => {
    if (pname === G.SYNC_STATUS) return clock.now() >= s.signalAt ? G.SIGNALED : G.UNSIGNALED;
    if (pname === G.SYNC_CONDITION) return G.SYNC_GPU_COMMANDS_COMPLETE;
    return ISSUE('getSyncParameter of ' + enumName(pname));
  }, { result: enumName });

  // what the context says of itself
  const asked = new Set();
  def('getExtension', ['s'], (name) => {
    asked.add(name);
    const has = {
      WEBGL_debug_renderer_info: caps.debugRendererInfo,
      KHR_parallel_shader_compile: caps.parallelCompile,
      EXT_disjoint_timer_query_webgl2: caps.timerQuery,
      EXT_texture_filter_anisotropic: caps.anisotropy > 0,
      WEBKIT_EXT_texture_filter_anisotropic: false,
      MOZ_EXT_texture_filter_anisotropic: false,
      EXT_color_buffer_float: caps.colorBufferFloat,
      EXT_color_buffer_half_float: caps.colorBufferHalfFloat,
      OES_texture_float_linear: caps.floatLinear,
      EXT_float_blend: caps.floatBlend,
      WEBGL_lose_context: false,
    };
    if (!(name in has)) ISSUE(`getExtension('${name}'): an extension the stand-in has not been taught (say in gl-tape.mjs whether a cell's card has it)`);
    return has[name] ? { ...(EXTENSION_CONSTANTS[name] || {}) } : null;
  }, { result: (r) => (r ? 'yes' : 'null') });
  def('getSupportedExtensions', [], () => ['WEBGL_debug_renderer_info', 'KHR_parallel_shader_compile', 'EXT_disjoint_timer_query_webgl2', 'EXT_texture_filter_anisotropic', 'EXT_color_buffer_float', 'EXT_color_buffer_half_float', 'OES_texture_float_linear', 'EXT_float_blend'].filter((n) => gl.getExtension.raw(n)));
  gl.getExtension.raw = (name) => ({ WEBGL_debug_renderer_info: caps.debugRendererInfo, KHR_parallel_shader_compile: caps.parallelCompile, EXT_disjoint_timer_query_webgl2: caps.timerQuery, EXT_texture_filter_anisotropic: caps.anisotropy > 0, EXT_color_buffer_float: caps.colorBufferFloat, EXT_color_buffer_half_float: caps.colorBufferHalfFloat, OES_texture_float_linear: caps.floatLinear, EXT_float_blend: caps.floatBlend })[name];
  const PARAMS = new Map([
    [G.MAX_TEXTURE_SIZE, () => caps.maxTextureSize], [G.MAX_CUBE_MAP_TEXTURE_SIZE, () => caps.maxCubeMapTextureSize],
    [G.MAX_RENDERBUFFER_SIZE, () => caps.maxRenderbufferSize], [G.MAX_3D_TEXTURE_SIZE, () => caps.max3DTextureSize],
    [G.MAX_ARRAY_TEXTURE_LAYERS, () => caps.maxArrayTextureLayers], [G.MAX_DRAW_BUFFERS, () => caps.maxDrawBuffers],
    [G.MAX_COLOR_ATTACHMENTS, () => caps.maxColorAttachments], [G.MAX_TEXTURE_IMAGE_UNITS, () => caps.maxTextureImageUnits],
    [G.MAX_COMBINED_TEXTURE_IMAGE_UNITS, () => caps.maxCombinedTextureImageUnits], [G.MAX_VERTEX_TEXTURE_IMAGE_UNITS, () => caps.maxTextureImageUnits],
    [G.MAX_VERTEX_ATTRIBS, () => caps.maxVertexAttribs], [G.MAX_VERTEX_UNIFORM_VECTORS, () => caps.maxVertexUniformVectors],
    [G.MAX_FRAGMENT_UNIFORM_VECTORS, () => caps.maxFragmentUniformVectors], [G.MAX_UNIFORM_BUFFER_BINDINGS, () => caps.maxUniformBufferBindings],
    [G.MAX_UNIFORM_BLOCK_SIZE, () => caps.maxUniformBlockSize], [G.MAX_SAMPLES, () => caps.maxSamples],
    [G.MAX_VIEWPORT_DIMS, () => Int32Array.from(caps.maxViewportDims)],
    [G.RENDERER, () => caps.maskedRenderer], [G.VENDOR, () => 'WebKit'], [G.VERSION, () => 'WebGL 2.0 (the GL tape)'], [G.SHADING_LANGUAGE_VERSION, () => 'WebGL GLSL ES 3.00 (the GL tape)'],
    [EXTENSION_CONSTANTS.WEBGL_debug_renderer_info.UNMASKED_RENDERER_WEBGL, () => (caps.debugRendererInfo ? caps.renderer : ISSUE('the unmasked renderer was asked of a context without WEBGL_debug_renderer_info'))],
    [EXTENSION_CONSTANTS.WEBGL_debug_renderer_info.UNMASKED_VENDOR_WEBGL, () => 'the GL tape'],
    [EXTENSION_CONSTANTS.EXT_texture_filter_anisotropic.MAX_TEXTURE_MAX_ANISOTROPY_EXT, () => caps.anisotropy],
    [TQ.GPU_DISJOINT_EXT, () => !!caps.disjoint], [TQ.TIMESTAMP_EXT, () => Math.round(clock.now() * 1e6)],
    [G.FRAMEBUFFER_BINDING, () => st.drawFbo], [G.READ_FRAMEBUFFER_BINDING, () => st.readFbo], [G.RENDERBUFFER_BINDING, () => st.rbo],
    [G.CURRENT_PROGRAM, () => st.program], [G.VERTEX_ARRAY_BINDING, () => st.vao], [G.ACTIVE_TEXTURE, () => G.TEXTURE0 + st.unit],
    [G.TEXTURE_BINDING_2D, () => st.units[st.unit].get(G.TEXTURE_2D) || null], [G.TEXTURE_BINDING_CUBE_MAP, () => st.units[st.unit].get(G.TEXTURE_CUBE_MAP) || null],
    [G.TEXTURE_BINDING_2D_ARRAY, () => st.units[st.unit].get(G.TEXTURE_2D_ARRAY) || null], [G.TEXTURE_BINDING_3D, () => st.units[st.unit].get(G.TEXTURE_3D) || null],
    [G.ARRAY_BUFFER_BINDING, () => st.buffers.get(G.ARRAY_BUFFER) || null], [G.ELEMENT_ARRAY_BUFFER_BINDING, () => (st.vao ? st.vao.element : st.buffers.get(G.ELEMENT_ARRAY_BUFFER) || null)],
    [G.UNIFORM_BUFFER_BINDING, () => st.buffers.get(G.UNIFORM_BUFFER) || null], [G.PIXEL_PACK_BUFFER_BINDING, () => st.buffers.get(G.PIXEL_PACK_BUFFER) || null],
    [G.PIXEL_UNPACK_BUFFER_BINDING, () => st.buffers.get(G.PIXEL_UNPACK_BUFFER) || null],
    [G.VIEWPORT, () => Int32Array.from(st.viewport)], [G.SCISSOR_BOX, () => Int32Array.from(st.scissor)],
    [G.COLOR_CLEAR_VALUE, () => Float32Array.from(st.clearColor)],
    [G.BLEND, () => st.enabled.has(G.BLEND)], [G.SCISSOR_TEST, () => st.enabled.has(G.SCISSOR_TEST)], [G.DEPTH_TEST, () => st.enabled.has(G.DEPTH_TEST)],
    [G.CULL_FACE, () => st.enabled.has(G.CULL_FACE)], [G.STENCIL_TEST, () => st.enabled.has(G.STENCIL_TEST)], [G.DITHER, () => st.enabled.has(G.DITHER)],
    [G.IMPLEMENTATION_COLOR_READ_FORMAT, () => G.RGBA], [G.IMPLEMENTATION_COLOR_READ_TYPE, () => G.UNSIGNED_BYTE],
    [G.UNPACK_ALIGNMENT, () => st.pixelStore.get(G.UNPACK_ALIGNMENT) ?? 4], [G.PACK_ALIGNMENT, () => st.pixelStore.get(G.PACK_ALIGNMENT) ?? 4],
    [G.UNPACK_FLIP_Y_WEBGL, () => !!st.pixelStore.get(G.UNPACK_FLIP_Y_WEBGL)], [G.UNPACK_PREMULTIPLY_ALPHA_WEBGL, () => !!st.pixelStore.get(G.UNPACK_PREMULTIPLY_ALPHA_WEBGL)],
    [G.ALIASED_LINE_WIDTH_RANGE, () => Float32Array.of(1, 1)], [G.ALIASED_POINT_SIZE_RANGE, () => Float32Array.of(1, 1024)],
    [G.SAMPLES, () => 0], [G.SAMPLE_BUFFERS, () => 0], [G.RED_BITS, () => 8], [G.GREEN_BITS, () => 8], [G.BLUE_BITS, () => 8], [G.ALPHA_BITS, () => 8], [G.DEPTH_BITS, () => 0], [G.STENCIL_BITS, () => 0],
  ]);
  def('getParameter', ['e'], (pname) => {
    const f = PARAMS.get(pname);
    if (!f) ISSUE(`getParameter(${enumName(pname)}): a parameter the stand-in has not been taught`);
    return f();
  }, { result: (v) => (v && typeof v === 'object' && v.__k ? nameObj(v) : ArrayBuffer.isView(v) ? '[' + Array.prototype.join.call(v, ',') + ']' : typeof v === 'number' && v > 0xff && NAME_OF.has(v) && !(v % 1) && v < 0x10000 && (v & (v - 1)) !== 0 ? String(v) : String(v)) });
  def('getIndexedParameter', ['e', 'i'], (target, i) => st.indexed.get((target === G.UNIFORM_BUFFER_BINDING ? G.UNIFORM_BUFFER : target) + ':' + i) || null, { result: nameObj });
  def('getInternalformatParameter', ['e', (v) => fmtName(v), 'e'], (_t, _f, pname) => (pname === G.SAMPLES ? Int32Array.of(caps.maxSamples) : ISSUE('getInternalformatParameter of ' + enumName(pname))));
  def('getError', [], () => { const e = st.error; st.error = G.NO_ERROR; return e; }, { result: (e) => (e === G.NO_ERROR ? 'NO_ERROR' : enumName(e)) });
  def('isContextLost', [], () => false, { result: boolName });
  def('getContextAttributes', [], () => ({ alpha: true, antialias: false, depth: false, stencil: false, premultipliedAlpha: true, preserveDrawingBuffer: false, powerPreference: 'default', failIfMajorPerformanceCaveat: false, desynchronized: false, ...(attrs || {}) }));

  // Every other method of WebGL2 is there, as on a real context, and refuses to be called.
  for (const name of WEBGL2_METHODS) {
    if (known.has(name)) continue;
    gl[name] = function () { ISSUE(`the stand-in does not know WebGL2's ${name}(): teach tools/lib/gl-tape.mjs how to write it down before an engine may call it`); };
  }
  // A lost context (the script's: gl.__tape.lose() and restore()). While it is lost every call does nothing and
  // answers as WebGL's lost context does: an object asked for is null, a question is null or false, getError says
  // CONTEXT_LOST_WEBGL once, a target is FRAMEBUFFER_UNSUPPORTED. The tape writes the call's name and "lost". On
  // restore the card's state is new and every object made before is gone.
  let lost = false, lostErrorSaid = false;
  const made = [];
  const lostAnswer = (name) => {
    if (name === 'isContextLost') return true;
    if (name === 'getError') { if (lostErrorSaid) return G.NO_ERROR; lostErrorSaid = true; return G.CONTEXT_LOST_WEBGL; }
    if (name === 'checkFramebufferStatus') return G.FRAMEBUFFER_UNSUPPORTED;
    if (name === 'getAttribLocation' || name === 'getFragDataLocation') return -1;
    if (/^is[A-Z]/.test(name)) return false;
    if (/^(?:create|get|fenceSync|clientWaitSync)/.test(name)) return name === 'clientWaitSync' ? G.WAIT_FAILED : null;
    return undefined;
  };
  // (what any method throws is the stand-in's own refusal, never the card's: a card sets an error and goes on)
  for (const name of Object.keys(gl)) {
    const f = gl[name];
    if (typeof f !== 'function') continue;
    const guarded = function () {
      if (lost) { rec(`${name} lost`); tape.noteCall(false); return lostAnswer(name); }
      let out;
      try { out = f.apply(this, arguments); } catch (err) { tape.noteRefusal(`${label}.${name}: ${err && err.message ? err.message : err}`); throw err; }
      if (out && typeof out === 'object' && out.__k && out.__gl === gl) made.push(out);
      return out;
    };
    if (f.raw) guarded.raw = f.raw;
    gl[name] = guarded;
  }
  gl.canvas = canvas;
  Object.defineProperties(gl, {
    drawingBufferWidth: { get: () => (canvas ? canvas.width : 0), enumerable: true },
    drawingBufferHeight: { get: () => (canvas ? canvas.height : 0), enumerable: true },
  });
  gl.drawingBufferColorSpace = 'srgb';
  gl.unpackColorSpace = 'srgb';
  /** For the script, never for an engine: the card's answers as they change in a run, and what is alive. */
  Object.defineProperty(gl, '__tape', {
    enumerable: false,
    value: {
      label, caps,
      set: (patch) => Object.assign(caps, patch),
      /** The card loses this context (the canvas's webglcontextlost is the page's to send). */
      lose: () => { lost = true; lostErrorSaid = false; tape.push(`${label}|# the context is lost`); },
      /** The context comes back with a new card state; what was made before it was lost is gone. */
      restore: () => {
        lost = false;
        for (const o of made) o.__dead = true;
        made.length = 0;
        st.program = null; st.vao = null; st.drawFbo = null; st.readFbo = null; st.rbo = null; st.unit = 0;
        for (const u of st.units) u.clear();
        st.buffers.clear(); st.indexed.clear(); st.viewport = [0, 0, 0, 0]; st.scissor = [0, 0, 0, 0];
        st.enabled.clear(); st.clearColor = [0, 0, 0, 0]; st.pixelStore.clear(); st.activeQuery.clear(); st.error = G.NO_ERROR;
        st.canvasBuffers = [G.BACK];
        tape.push(`${label}|# the context is restored`);
      },
      isLost: () => lost,
      live: () => ({ ...live }),
      asked: () => [...asked],
      state: st,
    },
  });
  return gl;
}

/** Every method a WebGL2 context has (WebGLRenderingContextBase and WebGL2RenderingContextBase, with their overloads). */
export const WEBGL2_METHODS = Object.freeze(['activeTexture', 'attachShader', 'beginQuery', 'beginTransformFeedback', 'bindAttribLocation', 'bindBuffer', 'bindBufferBase', 'bindBufferRange', 'bindFramebuffer', 'bindRenderbuffer', 'bindSampler', 'bindTexture', 'bindTransformFeedback', 'bindVertexArray', 'blendColor', 'blendEquation', 'blendEquationSeparate', 'blendFunc', 'blendFuncSeparate', 'blitFramebuffer', 'bufferData', 'bufferSubData', 'checkFramebufferStatus', 'clear', 'clearBufferfi', 'clearBufferfv', 'clearBufferiv', 'clearBufferuiv', 'clearColor', 'clearDepth', 'clearStencil', 'clientWaitSync', 'colorMask', 'compileShader', 'compressedTexImage2D', 'compressedTexImage3D', 'compressedTexSubImage2D', 'compressedTexSubImage3D', 'copyBufferSubData', 'copyTexImage2D', 'copyTexSubImage2D', 'copyTexSubImage3D', 'createBuffer', 'createFramebuffer', 'createProgram', 'createQuery', 'createRenderbuffer', 'createSampler', 'createShader', 'createTexture', 'createTransformFeedback', 'createVertexArray', 'cullFace', 'deleteBuffer', 'deleteFramebuffer', 'deleteProgram', 'deleteQuery', 'deleteRenderbuffer', 'deleteSampler', 'deleteShader', 'deleteSync', 'deleteTexture', 'deleteTransformFeedback', 'deleteVertexArray', 'depthFunc', 'depthMask', 'depthRange', 'detachShader', 'disable', 'disableVertexAttribArray', 'drawArrays', 'drawArraysInstanced', 'drawBuffers', 'drawElements', 'drawElementsInstanced', 'drawRangeElements', 'drawingBufferStorage', 'enable', 'enableVertexAttribArray', 'endQuery', 'endTransformFeedback', 'fenceSync', 'finish', 'flush', 'framebufferRenderbuffer', 'framebufferTexture2D', 'framebufferTextureLayer', 'frontFace', 'generateMipmap', 'getActiveAttrib', 'getActiveUniform', 'getActiveUniformBlockName', 'getActiveUniformBlockParameter', 'getActiveUniforms', 'getAttachedShaders', 'getAttribLocation', 'getBufferParameter', 'getBufferSubData', 'getContextAttributes', 'getError', 'getExtension', 'getFragDataLocation', 'getFramebufferAttachmentParameter', 'getIndexedParameter', 'getInternalformatParameter', 'getParameter', 'getProgramInfoLog', 'getProgramParameter', 'getQuery', 'getQueryParameter', 'getRenderbufferParameter', 'getSamplerParameter', 'getShaderInfoLog', 'getShaderParameter', 'getShaderPrecisionFormat', 'getShaderSource', 'getSupportedExtensions', 'getSyncParameter', 'getTexParameter', 'getTransformFeedbackVarying', 'getUniform', 'getUniformBlockIndex', 'getUniformIndices', 'getUniformLocation', 'getVertexAttrib', 'getVertexAttribOffset', 'hint', 'invalidateFramebuffer', 'invalidateSubFramebuffer', 'isBuffer', 'isContextLost', 'isEnabled', 'isFramebuffer', 'isProgram', 'isQuery', 'isRenderbuffer', 'isSampler', 'isShader', 'isSync', 'isTexture', 'isTransformFeedback', 'isVertexArray', 'lineWidth', 'linkProgram', 'makeXRCompatible', 'pauseTransformFeedback', 'pixelStorei', 'polygonOffset', 'readBuffer', 'readPixels', 'renderbufferStorage', 'renderbufferStorageMultisample', 'resumeTransformFeedback', 'sampleCoverage', 'samplerParameterf', 'samplerParameteri', 'scissor', 'shaderSource', 'stencilFunc', 'stencilFuncSeparate', 'stencilMask', 'stencilMaskSeparate', 'stencilOp', 'stencilOpSeparate', 'texImage2D', 'texImage3D', 'texParameterf', 'texParameteri', 'texStorage2D', 'texStorage3D', 'texSubImage2D', 'texSubImage3D', 'transformFeedbackVaryings', 'uniform1f', 'uniform1fv', 'uniform1i', 'uniform1iv', 'uniform1ui', 'uniform1uiv', 'uniform2f', 'uniform2fv', 'uniform2i', 'uniform2iv', 'uniform2ui', 'uniform2uiv', 'uniform3f', 'uniform3fv', 'uniform3i', 'uniform3iv', 'uniform3ui', 'uniform3uiv', 'uniform4f', 'uniform4fv', 'uniform4i', 'uniform4iv', 'uniform4ui', 'uniform4uiv', 'uniformBlockBinding', 'uniformMatrix2fv', 'uniformMatrix2x3fv', 'uniformMatrix2x4fv', 'uniformMatrix3fv', 'uniformMatrix3x2fv', 'uniformMatrix3x4fv', 'uniformMatrix4fv', 'uniformMatrix4x2fv', 'uniformMatrix4x3fv', 'useProgram', 'validateProgram', 'vertexAttrib1f', 'vertexAttrib1fv', 'vertexAttrib2f', 'vertexAttrib2fv', 'vertexAttrib3f', 'vertexAttrib3fv', 'vertexAttrib4f', 'vertexAttrib4fv', 'vertexAttribDivisor', 'vertexAttribI4i', 'vertexAttribI4iv', 'vertexAttribI4ui', 'vertexAttribI4uiv', 'vertexAttribIPointer', 'vertexAttribPointer', 'viewport', 'waitSync']);

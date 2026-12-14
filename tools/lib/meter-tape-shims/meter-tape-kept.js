// meter-tape-kept.js — how a value is written on the meters' tape, and read back (tools/meter-tape.mjs).
//
// One text for the page and for Node: in the copy of the tree that is recorded it is src/meter-tape-kept.js, and the
// replay in Node imports it from here. A value is kept as plain JSON:
//   a number, a string, a boolean, null                as itself (-0, NaN and the infinities as { $: 'n', v: '-0' })
//   undefined                                          { $: 'u' }
//   a typed array, an ArrayBuffer                      { $: 'Uint8Array', b: <base64 of its bytes> }
//   an array, a plain object                           as one, member by member (an object's hidden functions, such as
//                                                      the card's `_readSamplesSince`, in `$h`)
//   a Map, a Set, a Date                               { $: 'Map', v: [[k, v], …] }, { $: 'Set', v: […] }, { $: 'Date', v: <ms> }
//   an object of the page's that is not plain data     { $: 'r', i: <its number> }: a reference, by which the inside
//   (an element, an event, a function of the page)     reads it and calls it, each read an entry of its own
//   a function of the inside's handed out              { $: 'f', i: <its number> }
//   a door of the inside (a meter)                     { $: 'd', n: 'sync' }
//   an object of the inside's that is not plain data   { $: 'o', c: <its constructor's name> }
//   what does not end (a cycle), what is too deep      { $: 'cycle' }, { $: 'deep' }
// What a reference, a function or a door is, the caller says (`look`): the recorder and the replay each know their own.

const TYPED = ['Int8Array', 'Uint8Array', 'Uint8ClampedArray', 'Int16Array', 'Uint16Array', 'Int32Array', 'Uint32Array', 'Float32Array', 'Float64Array', 'BigInt64Array', 'BigUint64Array'];
const DEEP = 40;

/** Bytes to base64 and back, the same in the page and in Node. */
export function b64(bytes) {
  let s = '';
  for (let i = 0; i < bytes.length; i += 32768) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 32768));
  return btoa(s);
}
export function unb64(text) {
  const s = atob(text), out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}

export const isPlain = (v) => { const p = Object.getPrototypeOf(v); return p === Object.prototype || p === null; };
export const isTyped = (v) => ArrayBuffer.isView(v) && !(v instanceof DataView);

/** A number as JSON keeps it, or as words where JSON would lose it. */
export const keptNumber = (v) => (Object.is(v, -0) ? { $: 'n', v: '-0' } : Number.isFinite(v) ? v : { $: 'n', v: String(v) });

/**
 * A value as the tape keeps it. `look`: { ref(v) → a reference's number or undefined, fn(v) → an inside function's
 * number (given one on first sight) or undefined, door(v) → a door's name or undefined }.
 */
export function keep(v, look, depth = 0, seen = null) {
  if (v === undefined) return { $: 'u' };
  if (v === null) return null;
  const t = typeof v;
  if (t === 'number') return keptNumber(v);
  if (t === 'string' || t === 'boolean') return v;
  if (t === 'bigint') return { $: 'big', v: String(v) };
  if (t === 'symbol') return { $: 'sym', v: String(v.description) };
  const door = look.door(v);
  if (door !== undefined) return { $: 'd', n: door };
  const r = look.ref(v);
  if (r !== undefined) return { $: 'r', i: r };
  if (t === 'function') { const f = look.fn(v); return f !== undefined ? { $: 'f', i: f } : { $: 'o', c: 'Function' }; }
  if (depth > DEEP) return { $: 'deep' };
  if (isTyped(v)) return { $: v.constructor.name, b: b64(new Uint8Array(v.buffer, v.byteOffset, v.byteLength)) };
  if (v instanceof ArrayBuffer) return { $: 'ArrayBuffer', b: b64(new Uint8Array(v)) };
  seen = seen || new Set();
  if (seen.has(v)) return { $: 'cycle' };
  seen.add(v);
  try {
    if (Array.isArray(v)) { const out = new Array(v.length); for (let i = 0; i < v.length; i++) out[i] = keep(v[i], look, depth + 1, seen); return out; }
    if (v instanceof Map) return { $: 'Map', v: [...v].map(([k, x]) => [keep(k, look, depth + 1, seen), keep(x, look, depth + 1, seen)]) };
    if (v instanceof Set) return { $: 'Set', v: [...v].map((x) => keep(x, look, depth + 1, seen)) };
    if (v instanceof Date) return { $: 'Date', v: keptNumber(v.getTime()) };
    if (!isPlain(v)) return { $: 'o', c: (v.constructor && v.constructor.name) || '?' };
    const out = {};
    for (const k of Object.keys(v)) out[k === '$' ? '$$' : k] = keep(v[k], look, depth + 1, seen);
    const hidden = hiddenFns(v);
    if (hidden.length) { out.$h = {}; for (const k of hidden) out.$h[k] = keep(v[k], look, depth + 1, seen); }
    return out;
  } finally { seen.delete(v); }
}

/** The functions an object holds that are not enumerable (the card's `_readSamplesSince`): JSON does not carry them. */
export function hiddenFns(v) {
  const out = [];
  for (const k of Object.getOwnPropertyNames(v)) {
    const d = Object.getOwnPropertyDescriptor(v, k);
    if (d && !d.enumerable && 'value' in d && typeof d.value === 'function') out.push(k);
  }
  return out;
}

/**
 * A kept value made a value again. `make`: { ref(i) → the value of reference i, fn(i) → the inside's function i,
 * door(n) → the door n }.
 */
export function back(k, make) {
  if (k === null || typeof k !== 'object') return k;
  if (Array.isArray(k)) return k.map((x) => back(x, make));
  const tag = k.$;
  if (typeof tag === 'string') {
    if (tag === 'u') return undefined;
    if (tag === 'n') return k.v === '-0' ? -0 : Number(k.v);
    if (tag === 'big') return BigInt(k.v);
    if (tag === 'sym') return Symbol(k.v);
    if (tag === 'r') return make.ref(k.i);
    if (tag === 'f') return make.fn(k.i);
    if (tag === 'd') return make.door(k.n);
    if (tag === 'ArrayBuffer') return unb64(k.b).buffer;
    if (TYPED.includes(tag)) { const bytes = unb64(k.b), C = globalThis[tag]; return new C(bytes.buffer, bytes.byteOffset, bytes.byteLength / C.BYTES_PER_ELEMENT); }
    if (tag === 'Map') return new Map(k.v.map(([a, b]) => [back(a, make), back(b, make)]));
    if (tag === 'Set') return new Set(k.v.map((x) => back(x, make)));
    if (tag === 'Date') return new Date(back(k.v, make));
    if (tag === 'cycle' || tag === 'deep' || tag === 'o') return { $kept: tag, c: k.c };
  }
  const out = {};
  for (const key of Object.keys(k)) { if (key === '$h') continue; out[key === '$$' ? '$' : key] = back(k[key], make); }
  if (k.$h) for (const key of Object.keys(k.$h)) Object.defineProperty(out, key, { value: back(k.$h[key], make), enumerable: false, configurable: true, writable: true });
  return out;
}

/** Two kept values as one text each, for a compare. */
export const text = (k) => JSON.stringify(k);

/** The transcendental functions of Math, whose last bit is the engine's (meter-tape-math.js). */
export const TRANSCENDENTAL = Object.freeze(['sin', 'cos', 'tan', 'asin', 'acos', 'atan', 'atan2', 'sinh', 'cosh', 'tanh', 'asinh', 'acosh', 'atanh',
  'exp', 'expm1', 'log', 'log1p', 'log2', 'log10', 'cbrt', 'pow', 'hypot']);
/** The key of an argument list of numbers: each as its shortest text, -0 apart from 0. */
export const argKey = (a) => (a.length === 1 ? (Object.is(a[0], -0) ? '-0' : String(a[0])) : Array.from(a, (x) => (Object.is(x, -0) ? '-0' : String(x))).join(','));

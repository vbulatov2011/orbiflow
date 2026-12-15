// meter-tape-rec.js — the meters' tape, recorded: the runtime of tools/meter-tape.mjs in a copy of the tree (src/meter-tape-rec.js).
//
// The inside is the meters: the doors the shims beside them wrap (`door`), and what they hand out. Everything they meet
// is the outside: the page's calls into them, their questions and callbacks to the page, the GL pipe, the logger's
// globals (src/meter-tape-env.js). Each crossing is an entry of the tape, nested as it happened:
//   { k: 'in', w: 'sync.frame', a: [args], r: answer, t: time }   the outside calls a door's method (or makes a door: w 'sync()')
//   { k: 'in', f: 7, a, r, t }                                      the outside calls the inside's function 7 (a timer, a listener)
//   { k: 'in', p: 12, a: [value] | x, t }                           the page's promise 12, handed to the inside, settled
//   { k: 'out', i: 5, o: this, a, r }                               the inside calls the outside's function 5 (a question, onPop)
//   { k: 'get', i: 5, p: 'clientX', r }                             the inside reads a property of the outside's object 5
//   { k: 'set' | 'has' | 'keys' | 'del' | 'new', i, … }            the inside writes one, asks for one, lists them, makes one
// with `c`: the entries made while it ran, and `x`: { n, m } where it threw. An outside value that is not plain data
// crosses as a reference (meter-tape-kept.js): the inside is handed a proxy that writes each read and each call on the tape, and
// the replay hands it one that answers from the tape. `t` (the page's clock) is on every entry of the top and on an
// entry inside one only where it is not its parent's.
import { keep, keptNumber, isPlain, isTyped, hiddenFns } from './meter-tape-kept.js';

const OUTSIDE_RUNS = new Set(['out', 'get', 'set', 'has', 'keys', 'del', 'def', 'desc', 'new', 'proto']);

export const TAPE = {
  on: true,
  top: [],            // the entries of the top, in their order; the last may still be open
  stack: [],          // the entries open now
  names: {},          // reference → { as: where it was first met, k: 'f' (a function), 'o' (an object), 'p' (a promise) }
  fnNames: {},        // the inside's function → where it was first handed out
  env: {},            // what the logger's globals were (meter-tape-env.js)
  math: {},           // the browser's answers to the inside's transcendental functions, by argument (meter-tape-math.js)
  orphans: 0,         // entries made by the inside with nothing open (after a promise of the inside's own)
  /** The entries of the top that are complete, as lines of JSON, taken off the tape. */
  take() {
    const open = this.stack.length ? 1 : 0, n = this.top.length - open;
    const out = this.top.splice(0, n);
    return out.map((e) => JSON.stringify(e)).join('\n');
  },
  /** What the tape names, and whether anything is still open. */
  state() {
    const math = {};
    for (const [f, m] of Object.entries(this.math)) if (m.size) math[f] = [...m].map(([a, r]) => [a, keptNumber(r)]);
    return { names: this.names, fnNames: this.fnNames, env: this.env, math, orphans: this.orphans, open: this.stack.length, refs: nextRef - 1, fns: nextFn - 1 };
  },
};

const now = () => performance.now();
let nextRef = 1, nextFn = 1;
const REF_ID = new WeakMap(), REF_PROXY = new WeakMap(), PROXY_REAL = new WeakMap();
const FN_ID = new WeakMap(), FN_WRAP = new WeakMap(), WRAP_FN = new WeakMap();
const DOOR_NAME = new WeakMap(), DOOR_REAL = new WeakMap(), REAL_DOOR = new WeakMap();
const PROMISE_ID = new WeakMap();
/**
 * Values of the outside's that the inside is given in another's place where it reads them off an outside object: the
 * page's timers, read off `window` (src/load-context.js's `win.setTimeout`, since 0032d7e2), are the logger's own, which
 * number the inside's timers 1, 2, 3 (meter-tape-env.js): the page's numbers are the machine's.
 */
const IN_PLACE = new WeakMap();
export const inPlaceOf = (real, given) => { IN_PLACE.set(real, given); };

/**
 * Whether the inside's Math asked now is the inside's: an entry of the inside's is open, or no door is made yet (the
 * modules are being made, and a constant of theirs may be made of Math.exp). The page's own drawing, between the
 * entries, asks the same functions of the same files: that is not the inside's.
 */
export const recordingMath = () => {
  if (!TAPE.on) return false;
  const s = TAPE.stack;
  return s.length ? s[s.length - 1].k === 'in' : !madeDoors;
};
let madeDoors = 0;

/** Whether a touch of the outside is the inside's now: nothing of the outside's is running. */
export const recording = () => {
  if (!TAPE.on) return false;
  const s = TAPE.stack;
  return !s.length || !OUTSIDE_RUNS.has(s[s.length - 1].k);
};

function open(e) {
  const s = TAPE.stack, parent = s.length ? s[s.length - 1] : null;
  if (e.k === 'in') { const t = now(); if (!parent || t !== timeOf(parent)) e.t = t; }
  if (parent) (parent.c || (parent.c = [])).push(e);
  else { TAPE.top.push(e); if (e.k !== 'in') TAPE.orphans++; }
  s.push(e);
  return e;
}
const close = () => { TAPE.stack.pop(); };
function timeOf(e) {
  for (let i = TAPE.stack.indexOf(e); i >= 0; i--) if (TAPE.stack[i].t !== undefined) return TAPE.stack[i].t;
  return undefined;
}
const errOf = (err) => ({ n: String((err && err.name) || 'Error'), m: String((err && err.message) || err) });
const keyOf = (p) => (typeof p === 'symbol' ? `@@${p.description}` : String(p));

/** How the recorder knows what it has met (meter-tape-kept.js, keep). */
export const LOOK = {
  door: (v) => DOOR_NAME.get(v) ?? (REAL_DOOR.has(v) ? DOOR_NAME.get(REAL_DOOR.get(v)) : undefined),
  ref: (v) => (PROXY_REAL.has(v) ? REF_ID.get(PROXY_REAL.get(v)) : PROMISE_ID.get(v)),
  fn: (v) => (WRAP_FN.has(v) ? FN_ID.get(WRAP_FN.get(v)) : fnId(v, '?')),
};
const kept = (v) => keep(v, LOOK);

function fnId(f, as) {
  let id = FN_ID.get(f);
  if (id === undefined) { id = nextFn++; FN_ID.set(f, id); TAPE.fnNames[id] = as; }
  return id;
}

// ------------------------------------------------------------------------------------------------ the two ways across

/** A value of the outside's, as the inside is given it: references for what is not plain data. */
function intoInside(v, as, seen = null) {
  if (v === null || (typeof v !== 'object' && typeof v !== 'function')) return v;
  if (typeof v === 'function') return WRAP_FN.has(v) ? WRAP_FN.get(v) : refOf(v, 'f', as);
  if (DOOR_NAME.has(v) || PROXY_REAL.has(v)) return v;
  if (isTyped(v) || v instanceof ArrayBuffer || v instanceof DataView || v instanceof Date || v instanceof Map || v instanceof Set) return v;
  if (typeof Promise === 'function' && v instanceof Promise) return promiseOf(v, as);
  if (!Array.isArray(v) && !isPlain(v)) return refOf(v, 'o', as);
  seen = seen || new Map();
  if (seen.has(v)) return seen.get(v);
  seen.set(v, v);
  let copy = null;
  const keys = Array.isArray(v) ? v.keys() : Object.keys(v);
  for (const k of keys) {
    const x = v[k], y = intoInside(x, `${as}.${k}`, seen);
    if (y !== x && !copy) { copy = Array.isArray(v) ? v.slice() : { ...v }; seen.set(v, copy); }
    if (copy) copy[k] = y;
  }
  const hidden = Array.isArray(v) ? [] : hiddenFns(v);
  if (hidden.length) {
    if (!copy) { copy = { ...v }; seen.set(v, copy); }
    for (const k of hidden) Object.defineProperty(copy, k, { value: intoInside(v[k], `${as}.${k}`, seen), enumerable: false, configurable: true, writable: true });
  }
  return copy || v;
}

/** A value of the inside's, as the outside is given it: its own objects again, and the inside's functions wrapped. */
function intoOutside(v, as, seen = null) {
  if (v === null || (typeof v !== 'object' && typeof v !== 'function')) return v;
  if (PROXY_REAL.has(v)) return PROXY_REAL.get(v);
  if (typeof v === 'function') return WRAP_FN.has(v) || DOOR_NAME.has(v) ? v : wrapFn(v, as);
  if (DOOR_NAME.has(v)) return v;
  if (REAL_DOOR.has(v)) return REAL_DOOR.get(v);
  if (!Array.isArray(v) && !isPlain(v)) return v;
  seen = seen || new Map();
  if (seen.has(v)) return seen.get(v);
  seen.set(v, v);
  let copy = null;
  const keys = Array.isArray(v) ? v.keys() : Object.keys(v);
  for (const k of keys) {
    const x = v[k], y = intoOutside(x, `${as}.${k}`, seen);
    if (y !== x && !copy) { copy = Array.isArray(v) ? v.slice() : { ...v }; seen.set(v, copy); }
    if (copy) copy[k] = y;
  }
  return copy || v;
}

/** The inside's function, as the outside is given it: each call of it is an entry `in`. */
function wrapFn(f, as) {
  if (FN_WRAP.has(f)) return FN_WRAP.get(f);
  const id = fnId(f, as);
  const w = function (...args) {
    if (!TAPE.on) return f.apply(this, args);
    const e = open({ k: 'in', f: id });
    try {
      const a = args.map((x, i) => intoInside(x, `${TAPE.fnNames[id]}(${i})`));
      e.a = a.map(kept);
      const self = this === undefined || this === globalThis ? this : intoInside(this, `${TAPE.fnNames[id]}.this`);
      const r = f.apply(self, a);
      const o = intoOutside(r, `${TAPE.fnNames[id]}→`);
      e.r = kept(r);
      return o;
    } catch (err) { e.x = errOf(err); throw err; } finally { close(); }
  };
  FN_WRAP.set(f, w); WRAP_FN.set(w, f);
  return w;
}

/** A promise of the outside's, as the inside is given it: one of its own, settled in an entry `in` of its own. */
function promiseOf(p, as) {
  const id = nextRef++;
  TAPE.names[id] = { as, k: 'p' };
  let ok, no;
  const inner = new Promise((y, n) => { ok = y; no = n; });
  PROMISE_ID.set(inner, id);
  p.then((v) => {
    const e = open({ k: 'in', p: id });
    try { const x = intoInside(v, `${as}→`); e.a = [kept(x)]; ok(x); } finally { close(); }
  }, (err) => {
    const e = open({ k: 'in', p: id });
    try { e.x = errOf(err); no(err); } finally { close(); }
  });
  return inner;
}

/** An object or a function of the outside's, as the inside is given it: a proxy that writes what the inside does with it. */
function refOf(real, kind, as, name) {
  if (REF_PROXY.has(real)) return REF_PROXY.get(real);
  const id = name || nextRef++;
  REF_ID.set(real, id);
  TAPE.names[id] = { as: name || as, k: kind };
  const step = (k, more, act) => {
    const e = open({ k, i: id, ...more });
    try { return act(e); } catch (err) { e.x = errOf(err); throw err; } finally { close(); }
  };
  const fixed = (t, p) => { const d = Reflect.getOwnPropertyDescriptor(t, p); return d && !d.configurable && 'value' in d && !d.writable; };
  const proxy = new Proxy(real, {
    get(t, p) {
      const raw = Reflect.get(t, p);
      if (!recording()) return raw;
      const given = typeof raw === 'function' && IN_PLACE.has(raw) ? IN_PLACE.get(raw) : raw;
      return step('get', { p: keyOf(p) }, (e) => { const v = intoInside(given, `${TAPE.names[id].as}.${keyOf(p)}`); e.r = kept(v); return fixed(t, p) ? raw : v; });
    },
    set(t, p, x) {
      if (!recording()) return Reflect.set(t, p, x);
      const x2 = intoOutside(x, `${TAPE.names[id].as}.${keyOf(p)}=`);
      return step('set', { p: keyOf(p), a: kept(x) }, () => Reflect.set(t, p, x2));
    },
    has(t, p) {
      if (!recording()) return Reflect.has(t, p);
      return step('has', { p: keyOf(p) }, (e) => { const r = Reflect.has(t, p); e.r = r; return r; });
    },
    ownKeys(t) {
      if (!recording()) return Reflect.ownKeys(t);
      return step('keys', {}, (e) => { const r = Reflect.ownKeys(t); e.r = r.map(keyOf); return r; });
    },
    deleteProperty(t, p) {
      if (!recording()) return Reflect.deleteProperty(t, p);
      return step('del', { p: keyOf(p) }, (e) => { const r = Reflect.deleteProperty(t, p); e.r = r; return r; });
    },
    apply(t, self, args) {
      if (!recording()) return Reflect.apply(t, PROXY_REAL.get(self) ?? self, args);
      // (the inside's functions among the arguments are named where they are handed out, before they are kept)
      const self2 = intoOutside(self, `${TAPE.names[id].as}.this`), args2 = args.map((x, i) => intoOutside(x, `${TAPE.names[id].as}(${i})`));
      const more = {};
      if (self !== undefined && self !== globalThis) more.o = kept(self);
      more.a = args.map(kept);
      return step('out', more, (e) => {
        const r = Reflect.apply(t, self2, args2);
        const v = intoInside(r, `${TAPE.names[id].as}()`);
        e.r = kept(v);
        return v;
      });
    },
    construct(t, args) {
      if (!recording()) return Reflect.construct(t, args);
      const args2 = args.map((x, i) => intoOutside(x, `new ${TAPE.names[id].as}(${i})`));
      return step('new', { a: args.map(kept) }, (e) => {
        const r = Reflect.construct(t, args2);
        const v = intoInside(r, `new ${TAPE.names[id].as}`);
        e.r = kept(v);
        return v;
      });
    },
  });
  REF_PROXY.set(real, proxy); PROXY_REAL.set(proxy, real);
  return proxy;
}

/** A global of the page's under its own name (src/meter-tape-env.js), or undefined where the page has none. */
export function named(name, real) {
  if (real === undefined || real === null) return real;
  if (typeof real !== 'object' && typeof real !== 'function') return real;
  return refOf(real, typeof real === 'function' ? 'f' : 'o', name, name);
}

/** A function of the outside's that the inside imports (the GL pipe's maker): called by the inside, it is an entry `out`. */
export function outside(name, real) { return refOf(real, 'f', name, name); }

/** The door of the inside a factory makes: making it and every call of its methods are entries `in`. */
export function door(base, factory, prep = null) {
  let made = 0;
  return function (...args) {
    if (prep) args = prep(...args);
    if (!TAPE.on) return factory(...args);
    const name = made++ ? `${base}${made}` : base;
    madeDoors++;
    const e = open({ k: 'in', w: `${name}()` });
    try {
      const a = args.map((x, i) => intoInside(x, `${name}(${i})`));
      e.a = a.map(kept);
      const real = factory(...a);
      const d = doorOf(name, real);
      e.r = { $: 'd', n: name };
      return d;
    } catch (err) { e.x = errOf(err); throw err; } finally { close(); }
  };
}

function doorOf(name, real) {
  if (!real || typeof real !== 'object') return real;
  const d = {};
  const call = (key, f, get) => function (...args) {
    if (!TAPE.on) return f.apply(real, args);
    const e = open({ k: 'in', w: `${name}.${key}`, ...(get ? { g: 1 } : {}) });
    try {
      const a = args.map((x, i) => intoInside(x, `${name}.${key}(${i})`));
      e.a = a.map(kept);
      const r = f.apply(real, a);
      const o = intoOutside(r, `${name}.${key}→`);
      e.r = kept(r);
      return o;
    } catch (err) { e.x = errOf(err); throw err; } finally { close(); }
  };
  for (const key of Object.keys(real)) {
    const desc = Object.getOwnPropertyDescriptor(real, key);
    if ('value' in desc) {
      if (typeof desc.value === 'function') d[key] = call(key, desc.value, false);
      else Object.defineProperty(d, key, { enumerable: true, configurable: true, get: call(key, () => real[key], true) });
    } else Object.defineProperty(d, key, { enumerable: desc.enumerable, configurable: true, get: desc.get ? call(key, desc.get, true) : undefined, set: desc.set ? (v) => { real[key] = v; } : undefined });
  }
  DOOR_NAME.set(d, name); DOOR_REAL.set(d, real); REAL_DOOR.set(real, d);
  return d;
}

if (typeof window !== 'undefined') window.__meterTape = TAPE;

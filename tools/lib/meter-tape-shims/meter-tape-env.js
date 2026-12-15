// meter-tape-env.js — the logger's globals, through the tape's door (src/meter-tape-env.js in a recorded copy of the tree).
//
// The logger's three files (skip-log.js, skip-log-capture.js, skip-log-format.js) read the page's globals by name. In a
// recorded copy each of them begins with one more line, `import { navigator, … } from './meter-tape-env.js'`, and
// nothing else of them is changed: each global is then this module's, the page's own behind a proxy that writes on the
// tape what the inside reads of it and asks of it (meter-tape-rec.js, named). The replay gives the same names from the tape.
import { TAPE, named, inPlaceOf } from './meter-tape-rec.js';

/** The globals given, in the order of the line the copy's files begin with (tools/lib/meter-tape.mjs, ENV_NAMES). */
export const ENV_NAMES = ['navigator', 'location', 'document', 'window', 'screen', 'localStorage', 'sessionStorage', 'crypto',
  'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'fetch', 'ResizeObserver', 'MutationObserver', 'PerformanceObserver'];

const read = (k) => { try { return globalThis[k]; } catch { return undefined; } };
/**
 * In a recording the logger's ResizeObserver tells of no resize (the page asks for it: tools/lib/meter-tape.mjs,
 * tapePage). The browser tells of an element's first size at a rendering of its own, and where that falls among the
 * page's first tasks is the machine's: two recordings of one build parted there (Sun 13 Dec 2026, 21 cells of 195 in the
 * touch classes). In a cell the panes keep their size; the logger's observer only forgets a rect it keeps, which it
 * reads again from the element.
 */
class QuietResizeObserver { observe() {} unobserve() {} disconnect() {} }
const pick = (k) => {
  let v = k === 'localStorage' && typeof process === 'object' ? undefined : read(k);   // (Node warns when asked for one it has none of)
  if (k === 'ResizeObserver' && v && read('__meterTapeQuietResize')) v = QuietResizeObserver;
  TAPE.env[k] = v === undefined ? 'undefined' : v === null ? 'null' : typeof v;
  return named(k, v);
};

export const navigator = pick('navigator');
export const location = pick('location');
export const document = pick('document');
export const window = pick('window');
export const screen = pick('screen');
export const localStorage = pick('localStorage');
export const sessionStorage = pick('sessionStorage');
export const crypto = pick('crypto');
/**
 * The page's timers, with numbers of the logger's own: the page's number for a timer is one more than the last thing it
 * gave a number to (a frame asked for, a timer of the page's own), and where that falls is the machine's as well (two
 * recordings of a slider's cell parted at a timer numbered 150 and 151, Sun 13 Dec 2026). The logger is given 1, 2, 3, …
 * in the order it asks, which it only hands back to clear one. The same numbers are the inside's where it reads the
 * page's timers off `window` (src/load-context.js, since 0032d7e2: two recordings of a slider's cell parted at its
 * timer numbered 102 and 103, Tue 15 Dec 2026): meter-tape-rec.js, inPlaceOf.
 */
const timers = new Map();
let timerSeq = 0;
const timed = (k, clear) => {
  const real = read(k);
  if (typeof real !== 'function') return pick(k);
  TAPE.env[k] = 'function';
  const own = clear
    ? function (id) { const r = timers.get(id); timers.delete(id); return real.call(globalThis, r === undefined ? id : r); }
    : function (cb, ms, ...a) { const id = ++timerSeq; timers.set(id, real.call(globalThis, cb, ms, ...a)); return id; };
  inPlaceOf(real, own);
  return named(k, own);
};
export const setTimeout = timed('setTimeout', false);
export const clearTimeout = timed('clearTimeout', true);
export const setInterval = timed('setInterval', false);
export const clearInterval = timed('clearInterval', true);
export const fetch = pick('fetch');
export const ResizeObserver = pick('ResizeObserver');
export const MutationObserver = pick('MutationObserver');
export const PerformanceObserver = pick('PerformanceObserver');

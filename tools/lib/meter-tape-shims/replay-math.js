// replay-math.js — the inside's Math in a replay (tools/lib/meter-tape.mjs): its transcendental functions answer with
// the browser's answer to the same argument (meter-tape-math.js, the tape's table). An argument the browser was never
// asked is a difference: the inside computes something else than it did in the page.
import { TRANSCENDENTAL } from './meter-tape-kept.js';

const real = globalThis.Math, own = {};
for (const k of Object.getOwnPropertyNames(real)) own[k] = real[k];
for (const name of TRANSCENDENTAL) {
  const f = real[name];
  if (typeof f !== 'function') continue;
  own[name] = (...a) => {
    const s = globalThis.__meterTapeReplay;
    return s ? s.math(name, a, f) : f(...a);
  };
}
export { own as Math };

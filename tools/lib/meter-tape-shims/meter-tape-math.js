// meter-tape-math.js — the inside's Math, through the tape's door (src/meter-tape-math.js in a recorded copy of the tree).
//
// The browser's transcendental functions are the platform's, like its clock: Chrome 158 and Node 26 do not give the same
// last bit for Math.sin, Math.exp or Math.log10 of every argument (measured Sun 13 Dec 2026 on one cell: 41 of 1,283,
// 460 of 4,544 and 525 of 2,914 calls). So in a recorded copy every file of the meters' own (the four doors' files and
// what they import) begins with one more import, of this Math, on its first line: the page's own Math, whose
// transcendental functions write on the tape, for each argument the inside asks of them, the browser's answer
// (TAPE.math). The replay answers from that table (replay-math.js). The rest of Math is the page's, unchanged.
import { TAPE, recordingMath } from './meter-tape-rec.js';
import { TRANSCENDENTAL, argKey } from './meter-tape-kept.js';

const real = globalThis.Math, own = {};
for (const k of Object.getOwnPropertyNames(real)) own[k] = real[k];
for (const name of TRANSCENDENTAL) {
  const f = real[name];
  if (typeof f !== 'function') continue;
  const table = (TAPE.math[name] = TAPE.math[name] || new Map());
  own[name] = (...a) => {
    const r = f(...a);
    if (recordingMath()) { const k = argKey(a); if (!table.has(k)) table.set(k, r); }
    return r;
  };
}
export { own as Math };

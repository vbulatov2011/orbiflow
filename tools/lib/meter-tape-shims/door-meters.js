// The door of src/meters.js, recorded (tools/meter-tape.mjs), once the tree has one (spec-meters.md, lane H): in a
// recorded copy this file is src/meters.js, and the page's own is src/meters.real.js beside it. The four meters it is
// handed are doors of their own, so what it asks of them is on the tape inside its own calls.
import * as real from './meters.real.js';
import { door } from './meter-tape-rec.js';

export * from './meters.real.js';
export const createMeters = door('meters', real.createMeters);

// The door of src/fidelity.js, recorded (tools/meter-tape.mjs): in a recorded copy this file is src/fidelity.js, and the
// page's own is src/fidelity.real.js beside it. Its GL pipe is the outside's (door-fidelity-gl.js).
import * as real from './fidelity.real.js';
import { door } from './meter-tape-rec.js';

export * from './fidelity.real.js';
export const createFidelityTracker = door('fid', real.createFidelityTracker);

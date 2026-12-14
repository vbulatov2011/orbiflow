// The GL pipe of the fidelity tracker, as the outside's (tools/meter-tape.mjs): in a recorded copy this file is
// src/fidelity-gl.js, and the page's own is src/fidelity-gl.real.js beside it. What the tracker asks of the pipe, and
// every callback the pipe makes into the tracker (the bytes a readback brings), is on the tape: no JSON of the page
// carries them, and Node has no GL to make them again.
import * as real from './fidelity-gl.real.js';
import { outside } from './meter-tape-rec.js';

export * from './fidelity-gl.real.js';
export const createFidelityGL = outside('glPipe', real.createFidelityGL);

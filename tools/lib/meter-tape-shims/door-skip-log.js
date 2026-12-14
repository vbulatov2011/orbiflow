// The door of src/skip-log.js, recorded (tools/meter-tape.mjs): in a recorded copy this file is src/skip-log.js, and the
// page's own is src/skip-log.real.js beside it. What the logger asks of the page's globals goes through
// src/meter-tape-env.js (env.js).
import * as real from './skip-log.real.js';
import { door } from './meter-tape-rec.js';

export * from './skip-log.real.js';
export const createSkipLogger = door('log', real.createSkipLogger);

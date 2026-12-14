// The door of src/latency.js, recorded (tools/meter-tape.mjs): in a recorded copy this file is src/latency.js, and the
// page's own is src/latency.real.js beside it.
import * as real from './latency.real.js';
import { door } from './meter-tape-rec.js';

export * from './latency.real.js';
export const createLatencyMeter = door('lat', real.createLatencyMeter);

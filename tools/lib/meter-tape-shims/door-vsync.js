// The door of src/vsync.js, recorded (tools/meter-tape.mjs): in a recorded copy this file is src/vsync.js, and the
// page's own is src/vsync.real.js beside it. What the monitor would read of the browser when it is made (the kind of
// browser, its screens: navigator) is read here, as it reads it, and handed in: it is an input of the tape, and the
// replay hands in the same, or WebKit's.
import * as real from './vsync.real.js';
import { begunLate } from './rhythm.js';
import { door } from './meter-tape-rec.js';

export * from './vsync.real.js';
export const createSyncMonitor = door('sync', real.createSyncMonitor, (opts = {}, ...more) => [{
  ...opts,
  late: typeof opts.late === 'boolean' ? opts.late : begunLate(),
  slowScreens: opts.slowScreens !== undefined ? opts.slowScreens : real.defaultSlowScreens(),
  maxClockHz: opts.maxClockHz > 0 ? opts.maxClockHz : real.defaultMaxClockHz(),
}, ...more]);

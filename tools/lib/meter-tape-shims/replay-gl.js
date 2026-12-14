// replay-gl.js — the fidelity tracker's GL pipe in a replay (tools/lib/meter-tape.mjs): the tree's fidelity.js is given
// this module for its ./fidelity-gl.js, and what it asks of the pipe is answered from the tape, with every callback the
// pipe made into it (the readbacks' bytes) made again.
export function createFidelityGL(...args) { return globalThis.__meterTapeReplay.ref('glPipe')(...args); }

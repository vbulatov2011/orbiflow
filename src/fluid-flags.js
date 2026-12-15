// fluid-flags.js — the flags the fluid's engines share, defined once (the take-out lane fluid: rows fluid-09b, R2-07,
// and sw-15's three lines). fluid.fusePasses (read by fluid-gl.js, fluid-cusp-gl.js and fluid-sphere-gl.js) and
// fluid.batchSplat (fluid-gl.js and fluid-cusp-gl.js) were defined again in each module that reads them, with the same
// default and the same words. Each of the three imports this module, so a test that loads one of them alone still finds
// them defined.
//
// The page lists its flags in the order they were first defined (getFlags and flagDefs: orbiflow.flags, and the flags
// of the frame's perf record), and fluid-sphere-gl.js is the first of the three that the page runs. So this module also
// defines the sphere's two flags that stood before fluid.fusePasses in it, in their order, and fluid-sphere-gl.js imports
// it after all its other modules: the page's flags come in the same order as before.
import { defineFlag } from './flags.js';

defineFlag('fluid.sphereMrt', true, { desc: 'Render all 6 sphere cubemap faces in 1 WebGL2 MRT drawBuffers pass instead of 6 separate FBO binds' });
defineFlag('fluid.sphereDyeMrt', 0, { type: 'number', desc: 'Override MRT width (0=auto, 1, 3, or 6) for 512x512 sphere dye passes' });
defineFlag('fluid.fusePasses', true, { desc: 'Fuse clearP and fold-LUT symmetry sync passes into simulation shaders' });
defineFlag('fluid.batchSplat', true, { desc: 'Batch multi-jet velocity and dye splats into 1 vel + 1 dye pass with fused symmetry sync' });

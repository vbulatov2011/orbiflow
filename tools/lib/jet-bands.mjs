// Measure repeated contours in a Jets screenshot. A long band can belong
// to the flow itself. Compare like views before and after a change. This
// is a description of pixels, never a diagnosis or a pass/fail threshold.
// node tools/lib/jet-bands.mjs before.png after.png
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { decodePng } from './png.mjs';

import { measureJetBands } from '../../src/jet-bands.js';
export { measureJetBands };

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  for (const path of process.argv.slice(2)) console.log(JSON.stringify(measureJetBands(decodePng(readFileSync(path)))));
}

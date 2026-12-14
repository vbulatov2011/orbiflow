import path from 'node:path';
import { here } from '../harness.mjs';

export const HY = await import(path.join(here, '..', 'src', 'hyp.js'));

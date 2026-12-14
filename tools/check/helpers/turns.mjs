import path from 'node:path';
import { here } from '../harness.mjs';

export const TURNS = await import(path.join(here, '..', 'src', 'turn.js'));

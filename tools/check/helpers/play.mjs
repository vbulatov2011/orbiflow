import path from 'node:path';
import { here } from '../harness.mjs';

export const PLAY = await import(path.join(here, '..', 'src', 'play.js'));

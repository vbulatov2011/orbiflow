import path from 'node:path';
import { here } from '../harness.mjs';

export const CHART = await import(path.join(here, '..', 'src', 'chart.js'));

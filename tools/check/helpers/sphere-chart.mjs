import path from 'node:path';
import { here } from '../harness.mjs';

export const SPHERE_CHART = await import(path.join(here, '..', 'src', 'sphere-chart.js'));

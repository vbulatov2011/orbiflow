import { TURNS } from './turns.mjs';

export const turnBy = (a, b) => { const d = TURNS.qmul(b.slice(0, 4), TURNS.qconj(a.slice(0, 4))), s = Math.hypot(d[0], d[1], d[2]); if (s < 1e-15) return [0, 0, 0]; const g = (2 * Math.atan2(s, Math.abs(d[3])) * (d[3] < 0 ? -1 : 1)) / s; return [d[0] * g, d[1] * g, d[2] * g]; };

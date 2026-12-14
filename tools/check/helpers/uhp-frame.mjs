import { CHART } from './chart.mjs';

/**
 * The half-plane's frame in a picture W by H, by the page's own rule (src/chart.js, chartGeom): how far down its rim
 * stands, the px of a unit at i, and how far down i is. (Five checks had the rule written out, and measured from the
 * wrong place the day the rim went to the picture's foot: his note of Fri 11 Dec 2026, 16:40.)
 */
export const uhpFrame = (W, H) => { const G = CHART.chartGeom('uhp', W, H, 0, 1); return { y0: G.y0Base, S: G.SBase, iy: G.y0Base - G.SBase }; };

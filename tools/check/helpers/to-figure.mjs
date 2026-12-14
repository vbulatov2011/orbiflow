import { rest } from '../harness.mjs';

// (the Surface of one figure after another on a page that is open: by the address, as a step to the next surface goes)
export const toFigure = async (P, sig, more = '') => {
  await P.evaluate((h) => { window.__figure = window.orbiflow.stage.pose; location.hash = h; }, `k=${encodeURIComponent(sig)}${more}&tab=surface&print=commas`);
  await P.waitForFunction(() => window.orbiflow.stage.pose && window.orbiflow.stage.pose !== window.__figure, null, { timeout: 30000 });
  await rest(P);
};

import { uhpFrame } from './uhp-frame.mjs';

/** Where the middle of a page's picture, the point its view is centred on, is drawn, in px of the screen. */
export const middleOf = async (pg) => {
  const q = await pg.evaluate(() => { const r = document.getElementById('c2').getBoundingClientRect(), st = window.orbiflow.state(); return { x: r.left, y: r.top, W: r.width, H: r.height, uhp: st.kind !== 'E' && st.chart === 'uhp' }; });
  return [q.x + q.W / 2, q.y + (q.uhp ? uhpFrame(q.W, q.H).iy : q.H / 2)];
};

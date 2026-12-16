import { uhpFrame } from './uhp-frame.mjs';

/** Where the middle of a page's picture, the point its view is centred on, is drawn, in px of the screen. */
export const middleOf = async (pg) => {
  const q = await pg.evaluate(() => {
    const r = document.getElementById('c2').getBoundingClientRect(), st = window.orbiflow.state(), pv = window.orbiflow.paintView && window.orbiflow.paintView();
    return { x: r.left, y: r.top, W: r.width, H: r.height, cx: pv && pv.cx, cy: pv && pv.cy, uhp: st.kind !== 'E' && st.chart === 'uhp' };
  });
  return [q.x + (!q.uhp && Number.isFinite(q.cx) ? q.cx : q.W / 2), q.y + (q.uhp ? uhpFrame(q.W, q.H).iy : Number.isFinite(q.cy) ? q.cy : q.H / 2)];
};

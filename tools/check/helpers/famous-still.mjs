import { waitFrames } from '../harness.mjs';

/** The sheet at rest: the pointer off its boards, and what pops in standing still (a board is measured only then). */
export const famousStill = async (pg) => {
  await pg.mouse.move(1, 1);
  await pg.evaluate(() => Promise.all(document.getElementById('famous').getAnimations({ subtree: true }).map((x) => x.finished.catch(() => null))));
  // (a push of the catalog's boards is the page's own, frame by frame, and no CSS animation: across since Mon 7 Dec
  //  2026, and up to the kinds since his note of 14:29 that day. It is over when no board slides and no copy is left.)
  await pg.waitForFunction(() => { const f = window.orbiflow && window.orbiflow.famous, s = f && f.state ? f.state().slide : null; return !s || (!s.on && !s.ghosts); }, null, { timeout: 4000 }).catch(() => null);
  await waitFrames(pg, 1);
};

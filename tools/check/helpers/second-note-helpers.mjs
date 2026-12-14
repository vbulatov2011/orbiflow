import { HY } from './hy.mjs';

// ---- his second note on it, Tue 1 Dec 2026, with the state it happened on: "there's drift when I do drag in circles
// on poincare plane, make sure there's no drift ... meaning the angle gets rotated over time". The first cure held
// one stroke to one slide: a stroke across most of the disc began afresh on the way (87 to 177 degrees a round on
// that state), every new stroke began afresh (26 degrees for a round of four), and so did a round of the fingers too
// wide for one swipe. Now the picture is, always, the one it was put up with slid through the middle of the disc.
export function secondNoteHelpers() {
  const HIS = 'k=3333&p=01a.a23&c=2.63392_0_0&v=1_2.6628104208_0.8801066194_-1.2177852969&eye=-0.077_-0.025_1';
  const frame2 = (page) => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(0)))));
  const conesOf = (page, reach) => page.evaluate((reach) => { window.orbiflow.shot(); return window.orbiflow.scene().cones.filter((c) => !c.port && c.p[2] < Math.cosh(reach)).map((c) => [c.f, c.p[0], c.p[1], c.p[2]]); }, reach);
  const dH = (p, q) => Math.acosh(Math.max(1, p[2] * q[2] - p[0] * q[0] - p[1] * q[1]));
  const slidOnly = async (page, start) => {
    const mid = await page.evaluate(() => window.orbiflow.home()), B = HY.homeSlide(mid), now = await conesOf(page, 9);
    let worst = 0, seen = 0;
    for (const c of start) { const q = HY.apply(B, c.slice(1)); if (!(q[2] < Math.cosh(3))) continue; seen++; let bd = 9; for (const d of now) if (d[0] === c[0]) bd = Math.min(bd, dH(d.slice(1), q)); worst = Math.max(worst, bd); }
    return { worst, seen, far: 2 * Math.acosh(Math.max(1, mid[2])) };
  };
  const offFrom = async (page, start) => { const now = await conesOf(page, 9); return Math.max(...start.map((c) => Math.min(...now.filter((d) => d[0] === c[0]).map((d) => dH(d.slice(1), c.slice(1)))))); };
  return { HIS, frame2, conesOf, dH, slidOnly, offFrom };
}

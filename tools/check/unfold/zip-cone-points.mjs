import { contextOf, pick as pickDevices } from '../../lib/devices.mjs';
import { section, errors, ok, waitFrames, open, rest } from '../harness.mjs';

section('his note of Tue 15 Dec 2026, 13:27 ("they should zip up to cone points"): Zip shows crystallographic cone-point marks where zipped edges meet and at the end across cone-point orbifolds', async () => {
  const err0 = errors.length;
  const cases = [
    ['2222', [2, 2, 2, 2]],
    ['333', [3, 3, 3]],
    ['236', [6, 3, 2]],
    ['244', [4, 4, 2]],
    ['442', [4, 4, 2]],
    ['237', [7, 3, 2]],
    ['22x', [2, 2]],
    ['o33', [3, 3]],
    ['5.', [5]],
    ['(12).', [12]],
    ['23i', [Infinity, 3, 2]],
    ['o', []],
    ['x', []],
  ];
  const devIds = ['laptop', 'pixel-10'];
  const bad = [], seen = [];
  for (const id of devIds) {
    const dev = pickDevices(id)[0];
    for (const theme of ['dark', 'light']) {
      const { ctx, page: P } = await open(contextOf(dev, { colorScheme: theme }), 'k=2222&tab=surface&zip=5', true, true);
      for (const [sig, want] of cases) {
        await P.evaluate((h) => { location.hash = h; }, `k=${encodeURIComponent(sig)}&tab=surface&zip=9`);
        await P.waitForFunction(() => { const z = window.orbiflow.zip.state(); return z.open && z.drawn && z.pos === z.steps && !z.busy; }, null, { timeout: 30000 });
        await waitFrames(P, 2);
        const z = await P.evaluate(() => {
          const s = window.orbiflow.zip.state();
          const c = document.getElementById('zipc').getBoundingClientRect();
          return {
            marks: s.marks,
            inBox: s.marks.every((m) => m.x > 0 && m.x < c.width && m.y > 0 && m.y < c.height && m.alpha > 0.5),
            fills: new Set(s.marks.map((m) => m.fill)).size,
            w: c.width,
            h: c.height,
          };
        });
        const got = z.marks.map((m) => (Number.isFinite(m.order) ? m.order : Infinity)).sort((a, b) => b - a);
        const exp = want.slice().sort((a, b) => b - a);
        const same = got.length === exp.length && got.every((v, i) => v === exp[i]);
        if (!same || !z.inBox || (exp.length > 0 && z.fills !== exp.length)) {
          bad.push(`${id}/${theme}/${sig}: got [${got.join(',')}] want [${exp.join(',')}], inBox=${z.inBox}, fills=${z.fills}`);
        }
        seen.push(`${id}/${theme}/${sig}:${got.length}`);
      }
      // Mid-zip purse phase on 2222 (step 4 of 5 at 4.7): 3 previous + 1 active = 4 cone marks, non-overlapping
      await P.evaluate(() => { location.hash = 'k=2222&tab=surface&zip=4.7'; });
      await P.waitForFunction(() => { const z = window.orbiflow.zip.state(); return z.open && z.drawn && Math.abs(z.pos - 4.7) < 0.05 && !z.busy; }, null, { timeout: 30000 });
      await waitFrames(P, 2);
      const mid = await P.evaluate(() => {
        const s = window.orbiflow.zip.state();
        let minD = Infinity;
        for (let i = 0; i < s.marks.length; i++) {
          for (let j = i + 1; j < s.marks.length; j++) {
            minD = Math.min(minD, Math.hypot(s.marks[i].x - s.marks[j].x, s.marks[i].y - s.marks[j].y));
          }
        }
        return { orders: s.marks.map((m) => m.order), minD };
      });
      if (mid.orders.length !== 4 || !mid.orders.every((o) => o === 2) || !(mid.minD > 16)) {
        bad.push(`${id}/${theme}/2222@4.7: orders=${JSON.stringify(mid.orders)}, minD=${mid.minD.toFixed(1)}`);
      }
      await ctx.close();
    }
  }
  ok(bad.length === 0, 'across laptop and Pixel 10 in dark and light themes, cone-point surfaces show their order-matched crystallographic cone-point marks during zip and at the end while non-cone surfaces (o, ×) show none', bad.length ? bad.join('; ') : `(${seen.length} views checked)`);
  ok(errors.length === err0, 'no error on the page through it', errors.slice(err0, err0 + 4).join(' | '));
}, 24);

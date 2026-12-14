import { contextOf, pick as pickDevices } from '../../lib/devices.mjs';
import { section, errors, ok, openBare, rest } from '../harness.mjs';

section('his note of Fri 11 Dec 2026, 18:30 ("in the four star two, the clocks animation, there\'s a lot of empty space, too much"): on the plane the scrolls of the Clocks cover two fifths of the picture or more, on 4∗2 and on every other surface of the list; on the hyperbolic plane a scroll near the middle is no speck', async () => {
  const err0 = errors.length;
  // (his iPad, where he spoke from: the size its Chrome reported, tools/lib/devices.mjs)
  const ipad = { ...contextOf(pickDevices('ipad-chrome')[0]), colorScheme: 'dark' };
  // How much of the pane the scrolls cover: a round of a scroll's reach about each scroll that stands in the pane,
  // over the pane's area. (A scroll's own ink is a part of its round, the same part on every surface.) A scroll
  // stood on its piece's own point, however near a wall that was, and was sized by that: on 4∗2 this was 0.07, on
  // ∗333 and 2∗22 0.31, on 333 0.40.
  const cover = (pg) => pg.evaluate(() => {
    const c = window.orbiflow.clocks(), el = document.getElementById('stage2'), r = el.getBoundingClientRect();
    if (!c || !c.at || !c.at.length) return null;
    let sum = 0, inside = 0, most = 0;
    for (const a of c.at) { most = Math.max(most, a.px); if (a.x < 0 || a.y < 0 || a.x > r.width || a.y > r.height) continue; sum += Math.PI * a.px * a.px; inside++; }
    return { inside, reach: c.reach, cover: sum / (r.width * r.height), most, w: r.width, h: r.height };
  });
  const flat = ['4*2', '*333', '333', '*2222', '2*22', '3*3', '*442', '*632', '442', '632', '2222', 'o', '22*', '**', '*x', '22x', 'xx'];
  const got = [];
  for (const sig of flat) {
    const { ctx, page } = await openBare(ipad, `k=${sig}&print=clocks&marks=0`);
    await page.waitForFunction(() => { const c = window.orbiflow.clocks(); return c && c.on && c.at && c.at.length > 0; }, null, { timeout: 20000 }).catch(() => null);
    await rest(page);
    got.push({ sig, ...(await cover(page) || { cover: 0, inside: 0, reach: 0 }) });
    await ctx.close();
  }
  const four = got[0], least = got.reduce((a, b) => (b.cover < a.cover ? b : a));
  ok(four.cover >= 0.4 && four.reach > 0.5,
    'on 4∗2, at his iPad\'s size, the scrolls cover two fifths of the picture (they covered 0.07 of it, each a quarter as far across as its piece has room for)',
    `(${four.inside} scrolls in the pane, each reaching ${four.reach.toFixed(3)}; they cover ${four.cover.toFixed(2)})`);
  ok(got.every((g) => g.inside > 0 && g.cover >= 0.4),
    `and on each of the ${flat.length} flat surfaces of the list (the wallpaper groups with their mirrors, turns and glides)`,
    `(the least ${least.cover.toFixed(2)}, on ${least.sig}; ${got.map((g) => `${g.sig} ${g.cover.toFixed(2)}`).join(', ')})`);
  // the hyperbolic plane: about the middle of the disc a scroll is a twentieth of the pane across or more (on 3∗4 it reached 0.032, six pixels)
  const hyp = [];
  for (const sig of ['3*4', '4*3', '*3333', '23*', '3333']) {
    const { ctx, page } = await openBare(ipad, `k=${sig}&print=clocks&marks=0`);
    await page.waitForFunction(() => { const c = window.orbiflow.clocks(); return c && c.on && c.at && c.at.length > 0; }, null, { timeout: 20000 }).catch(() => null);
    await rest(page);
    hyp.push({ sig, ...(await cover(page) || { most: 0, w: 1, reach: 0 }) });
    await ctx.close();
  }
  // (beside the pane's shorter side, which the picture is fitted to: the pane is the whole window since his notes of
  //  16:38 and 18:24 of that day, and half as wide again as it is high)
  const least2 = (g) => Math.min(g.w, g.h || g.w);
  ok(hyp.every((g) => g.most >= 0.02 * least2(g)) && hyp[0].most >= 0.04 * least2(hyp[0]) && hyp[0].reach > 0.15,
    'on the hyperbolic plane the largest scroll in sight is no speck: on 3∗4 it reaches a twenty-fifth of the pane\'s shorter side or more (it reached 0.032 of a unit, six pixels), and on 4∗3 (it was eleven pixels), ∗3333, 23∗ and 3333 a fiftieth or more',
    `(${hyp.map((g) => `${g.sig}: reach ${g.reach.toFixed(3)}, ${g.most.toFixed(0)} px of ${least2(g).toFixed(0)}`).join('; ')})`);
  // a piece that goes on for ever has no middle: a rosette's wedge and a surface with a funnel keep their scroll where
  // it stood (the first cut of the rule took a narrow wedge for a closed piece: on 5• the scroll stood far out, five
  // times as large)
  const open = [];
  for (const sig of ['5.', '*3.', '*6.', '22f', '23f']) {
    const { ctx, page } = await openBare(ipad, `k=${sig}&print=clocks&marks=0`);
    await page.waitForFunction(() => { const c = window.orbiflow.clocks(); return c && c.on && c.at && c.at.length > 0; }, null, { timeout: 20000 }).catch(() => null);
    await rest(page);
    const g = await page.evaluate(() => { const c = window.orbiflow.clocks(), r = document.getElementById('stage2').getBoundingClientRect(); let most = 0, inside = 0; for (const a of c.at) { most = Math.max(most, a.px); if (a.x >= 0 && a.y >= 0 && a.x <= r.width && a.y <= r.height) inside++; } return { copies: c.at.length, inside, reach: c.reach, most, w: r.width, h: r.height }; });
    open.push({ sig, ...g });
    await ctx.close();
  }
  ok(open.every((g) => g.copies > 0 && g.inside === g.copies && g.most >= 0.04 * least2(g) && g.most <= 0.2 * least2(g)),
    'a rosette\'s wedge and a surface with a funnel are as they were: on 5•, ∗3•, ∗6•, 22f and 23f every scroll stands in the pane, and the largest reaches a twenty-fifth to a fifth of its shorter side',
    `(${open.map((g) => `${g.sig}: ${g.inside} of ${g.copies} in the pane, reach ${g.reach.toFixed(3)}, ${g.most.toFixed(0)} px of ${least2(g).toFixed(0)}`).join('; ')})`);
  ok(errors.length === err0, 'no error was logged', errors.slice(err0, err0 + 3).join(' | '));
}, 4);

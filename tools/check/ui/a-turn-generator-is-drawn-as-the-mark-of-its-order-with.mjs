import { contextOf, pick as pickDevices } from '../../lib/devices.mjs';
import { section, errors, ok, waitFrames, openBare } from '../harness.mjs';

section('his notes of Fri 11 Dec 2026, 15:37 and 18:26 ("use the crystallographic symbol which shows the direction of rotation because I\'m doing everything cyclically"; "the four-fold rotation is just a yellow dot with a circle ... the symbols should indicate direction"): a turn generator is drawn as the mark of its order, with tails that point the way it turns; a half turn as a lens with none', async () => {
  const err0 = errors.length;
  const ipad = { ...contextOf(pickDevices('ipad-chrome')[0]), colorScheme: 'dark' };
  // The card's rows, each with the pointer on it: what the overlay says it drew (tc-over.js: the mark's order, its
  // sense, how many tails), how much ink is on the overlay's canvas within 30 px of the mark, and which way the
  // generator carries a point of the picture near the mark, as the page's own map of the generator has it (`carry`).
  const rowsOf = async (pg) => {
    const out = [];
    const n = await pg.locator('.tc-gen').count();
    for (let i = 0; i < n; i++) {
      await pg.hover(`.tc-gen[data-gen="${i}"] .tc-name`); await waitFrames(pg, 6);
      out.push(await pg.evaluate((i) => {
        const t = window.orbiflow.tc(), o = t.over, g = (t.card.gens || [])[i] || {}, c = document.getElementById('tc-over');
        let ink = 0, far = 0;
        if (o.mark && c && c.width) {
          const k = c.width / c.clientWidth, d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
          for (let y = Math.max(0, Math.round((o.mark.y - 30) * k)); y < Math.min(c.height, Math.round((o.mark.y + 30) * k)); y++) for (let x = Math.max(0, Math.round((o.mark.x - 30) * k)); x < Math.min(c.width, Math.round((o.mark.x + 30) * k)); x++) {
            if (d[4 * (y * c.width + x) + 3] > 60) { ink++; far = Math.max(far, Math.hypot(x / k - o.mark.x, y / k - o.mark.y)); }
          }
          ink /= k * k;
        }
        // (the page's own account of where the generator carries a point of the canvas: a point 40 px to the right of the mark)
        let turned = 0;
        if (o.mark && window.orbiflow.tcCarry) { const q = window.orbiflow.tcCarry([[o.mark.x + 40, o.mark.y]]); if (q && q[0]) { const z = 40 * (q[0][1] - o.mark.y); turned = z < 0 ? 1 : z > 0 ? -1 : 0; } }
        return { name: g.name, what: g.what, type: o.type, mark: o.mark, ink, far, turned };
      }, i));
    }
    return out;
  };
  const all = [];
  // [the surface, the orders of its turn generators in the card's order (0: no turn)]
  for (const [sig, orders] of [['442', [4, 4]], ['632', [6, 3]], ['333', [3, 3]], ['2222', [2, 2, 2]], ['4*2', [0, 4]], ['3333', [3, 3, 3]], ['432', [4, 3]], ['4.', [4]], ['o', [0, 0]]]) {
    const { ctx, page } = await openBare(ipad, `k=${sig}&print=jets`);
    await page.waitForFunction(() => { const fl = window.orbiflow.fluid(); return fl && fl.ready; }, null, { timeout: 20000 }).catch(() => null);
    await page.click('#print-tc'); await waitFrames(page, 8);
    const rows = await rowsOf(page);
    all.push({ sig, orders, rows });
    await ctx.close();
  }
  const turns = all.flatMap((a) => a.rows.map((r, i) => ({ sig: a.sig, want: a.orders[i], ...r }))).filter((r) => r.want > 0);
  const some = (list) => list.slice(0, 4).map((r) => `${r.sig} ${r.name}: ${r.type}, order ${r.mark ? r.mark.order : '-'}, sense ${r.mark ? r.mark.sense : '-'}, ${r.mark ? r.mark.tails : '-'} tails, ${Math.round(r.ink)} px of ink out to ${r.far.toFixed(0)} px`).join('; ');
  ok(all.every((a) => a.rows.length === a.orders.length) && turns.length >= 15 && turns.every((r) => r.type === 'turn' && r.mark && r.mark.order === r.want),
    'on the plane, the hyperbolic plane, the sphere and a rosette, every turn generator of the card is drawn as the mark of its own order',
    `(${turns.length} turns on ${all.length} surfaces; ${some(turns)})`);
  const many = turns.filter((r) => r.want >= 3), half = turns.filter((r) => r.want === 2);
  ok(many.length >= 10 && many.every((r) => r.mark.tails === r.want && Math.abs(r.mark.sense) === 1),
    'a turn by a third, a quarter, a fifth or a sixth has a tail at every corner of its mark, and the mark has a sense',
    `(${many.length} of them; ${some(many)})`);
  ok(many.every((r) => r.ink > 150 && r.far > 13 && r.far < 30),
    'it is a mark to be found on a busy picture, and no more: 150 px of ink or more, reaching 13 to 30 px from the centre (the dot in its ring was 12.5 px across the ring)',
    `(${some(many)})`);
  ok(half.length >= 3 && half.every((r) => r.mark.tails === 0 && r.mark.sense === 0 && r.ink > 60),
    'a half turn goes neither way: a lens, and no tails',
    `(${half.length} of them; ${some(half)})`);
  const told = many.filter((r) => r.turned !== 0);
  ok(told.length === many.length && told.every((r) => r.turned === r.mark.sense),
    'the tails point the way the generator turns the picture: a point beside the mark is carried round it that way (the page\'s own map of the generator, by which the film\'s symmetry is measured)',
    `(${told.length} of ${many.length} told; ${many.slice(0, 5).map((r) => `${r.sig} ${r.name}: mark ${r.mark.sense}, carried ${r.turned}`).join('; ')})`);
  const others = all.flatMap((a) => a.rows.map((r, i) => ({ sig: a.sig, want: a.orders[i], ...r }))).filter((r) => r.want === 0);
  ok(others.length >= 3 && others.every((r) => !r.mark && r.type !== 'turn'),
    'a mirror and a slide have no such mark: their own line, as before',
    `(${others.map((r) => `${r.sig} ${r.name}: ${r.type}`).join('; ')})`);
  ok(errors.length === err0, 'no error was logged', errors.slice(err0, err0 + 3).join(' | '));
}, 3);

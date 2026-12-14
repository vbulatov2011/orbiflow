import { section, errors, ok } from '../harness.mjs';
import { FIGURES } from '../helpers/figures.mjs';
import { HIS_OO } from '../helpers/his-oo.mjs';
import { pct } from '../helpers/pct.mjs';
import { stepped } from '../helpers/stepped.mjs';

for (const [where, views] of [
  // (his own address has cuts in it, and opens with Decompose on, as he had it: one painter draws every zoom then. With it
  // off the folding painter draws up to some zoom, and gives way to the other there)
  ['the disc and Klein\'s chart', { 'disc, his own': HIS_OO + '&chart=disc', disc: HIS_OO + '&chart=disc&dec=0', klein: HIS_OO + '&chart=klein&dec=0' }],
  ['the half-plane', { 'half-plane, his own': HIS_OO + '&chart=uhp', 'half-plane': HIS_OO + '&chart=uhp&dec=0' }],
  ['the plane and the globe', { 632: 'k=632', '∗532': 'k=*532' }],
]) {
  section(`his note of Fri 11 Dec 2026, 22:04, from the iPad ("If I zoom out, the, the outline of the thing just appears and disappears"): zoomed by hundredths from 0.4 to 4 and back, no figure, outline, filling or line comes, goes or changes its thickness in one frame, in any print of figures or lines: ${where}`, async () => {
    const err0 = errors.length, rows = [], said = [];
    for (const [name, hash] of Object.entries(views)) {
      for (const print of FIGURES) {
        const { ctx, page } = await stepped(`${hash}&print=${print}&marks=0`);
        const z = await page.evaluate(async () => ({ in: await window.__drive.zoom(0.4, 4), out: await window.__drive.zoom(4, 0.4), state: [window.orbiflow.state().print, window.orbiflow.state().chart] }));
        await ctx.close();
        said.push(`${name} ${print} ${pct(z.in.max)}/${pct(z.out.max)}`);
        for (const way of ['in', 'out']) {
          const w = z[way];
          if (!(w.max <= 0.05 && w.frames > 100)) rows.push(`${name}, ${print}, zooming ${way}: ${pct(w.max)} of white in the cell at (${w.x}, ${w.y}) as the zoom came to ${w.at} (${w.was} → ${w.is}), and ${w.over} cells in all above 5% in ${w.frames} frames, to ${w.end}`);
        }
      }
    }
    ok(rows.length === 0 && said.length === FIGURES.length * Object.keys(views).length, `${where}: from one frame of the zoom to the next no cell of 8 px changes its light by more than 5% beyond the zoom itself: Voronoi, Scrolls, Commas, Pinwheels, the Weave, Pebbles and the Clocks, in and out`,
      rows.length ? rows.join('; ') : `(the worst cell, in/out: ${said.join('; ')})`);
    ok(errors.length === err0, 'no error was logged', errors.slice(err0, err0 + 3).join(' | '));
  }, 45);
}

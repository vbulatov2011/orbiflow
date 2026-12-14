import { section, errors, ok } from '../harness.mjs';
import { FIGURES } from '../helpers/figures.mjs';
import { pct } from '../helpers/pct.mjs';
import { stepped } from '../helpers/stepped.mjs';

section('his note of Fri 11 Dec 2026, 10:14, from the laptop ("I\'m scrolling Pebbles at 632, and I ... have some jerks"): in a slow drag over a wallpaper nothing but the place of the picture changes from frame to frame, at the zooms he had, in any print of figures or lines', async () => {
  const err0 = errors.length, rows = [], said = [];
  // (his view of that minute, zoom 0.47, and the zooms of the same minutes; a pixel a frame, so that a pebble's fill
  // and its rim come into the picture one by one at its edges. And ∗442, whose mirrors turn half of the copies over)
  for (const [sig, zooms] of [['632', [0.467, 1, 1.55]], ['*442', [0.467]]]) {
    for (const print of FIGURES) {
      const { ctx, page } = await stepped(`k=${sig}&print=${print}&marks=0`);
      const got = await page.evaluate(async (zooms) => {
        const out = [];
        for (const z of zooms) { window.orbiflow.setZoom(z, true); await window.__step.frames(40); out.push({ z, ...(await window.__drive.drag(40, 1)) }); }
        return out;
      }, zooms);
      await ctx.close();
      for (const w of got) {
        said.push(`${sig} ${print} ${w.z}: ${pct(w.max)}`);
        if (!(w.max <= 0.015 && w.frames === 40)) rows.push(`${sig}, ${print} at zoom ${w.z}: ${pct(w.max)} of white in the cell at (${w.x}, ${w.y}), ${w.at}`);
      }
    }
  }
  ok(rows.length === 0 && said.length === 4 * FIGURES.length, 'over 632 at zoom 0.467, 1 and 1.55, and over ∗442, dragged by one pixel a frame: no cell of 8 px changes its light by more than 1.5% beyond the shift itself in any of 40 frames (no pebble\'s rim comes and goes), in each of the seven prints',
    rows.length ? rows.join('; ') : `(the worst cell: ${said.join('; ')})`);
  ok(errors.length === err0, 'no error was logged', errors.slice(err0, err0 + 3).join(' | '));
}, 30);

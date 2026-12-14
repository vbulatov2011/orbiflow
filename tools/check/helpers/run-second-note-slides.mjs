import { ok, waitFrames, settled, open, state } from '../harness.mjs';
import { secondNoteHelpers } from './second-note-helpers.mjs';

export async function runSecondNoteSlides(mode) {
  const { frame2, conesOf, slidOnly } = secondNoteHelpers();
  const G = (await open({ viewport: { width: 1440, height: 900 } }, 'k=234567' + mode, true)).page, name = mode ? 'the commas' : 'the chainmail';
  await waitFrames(G, 2);
  await G.evaluate(() => { window.orbiflow.choose({ f: 0 }); window.orbiflow.choose({ f: 1 }); window.orbiflow.cut(); }); await settled(G);
  await G.evaluate(() => { const st = window.orbiflow.state(); window.orbiflow.choose({ c: st.cuts[0].id }); window.orbiflow.choose({ f: 2 }); window.orbiflow.cut(); }); await settled(G);
  await G.evaluate(() => { window.orbiflow.choose({ f: 3 }); window.orbiflow.choose({ f: 4 }); window.orbiflow.cut(); }); await settled(G);
  await G.click('#reset2'); await settled(G);
  const ids = (await state(G)).cuts.map((c) => c.id), start = await conesOf(G, 3.2);
  const gg = await G.evaluate(() => { const r = document.querySelector('.stage-disc').getBoundingClientRect(); return { cx: r.left + r.width / 2, cy: r.top + r.height / 2, R: Math.max(10, (0.94 * Math.min(r.width, r.height)) / 2) }; });
  const stroke = async (z0, z1) => { const at = (z) => [gg.cx + gg.R * z[0], gg.cy - gg.R * z[1]]; await G.mouse.move(...at(z0)); await G.mouse.down(); for (let i = 1; i <= 8; i++) { await G.mouse.move(...at([z0[0] + ((z1[0] - z0[0]) * i) / 8, z0[1] + ((z1[1] - z0[1]) * i) / 8])); await frame2(G); } await G.waitForTimeout(110); await G.mouse.up(); await settled(G); };
  let worst = 0, gap = 0, seen = 9, far = 0, slides = 0;
  for (let round = 0; round < 3; round++) for (const id of ids) {
    await G.evaluate((id) => window.orbiflow.show(id), id); await settled(G);
    slides++;
    gap = Math.max(gap, await G.evaluate((id) => { window.orbiflow.shot(); const ls = window.orbiflow.scene().lines.filter((l) => String(l.c) === String(id)); return ls.length ? Math.min(...ls.map((l) => Math.asinh(Math.abs(l.n[2])))) : 9; }, id));
    let h = await slidOnly(G, start); worst = Math.max(worst, h.worst); seen = Math.min(seen, h.seen); far = Math.max(far, h.far);
    await stroke([0.1, 0.05], [0.45, -0.2]); await stroke([0.2, -0.3], [-0.25, 0.3]);
    h = await slidOnly(G, start); worst = Math.max(worst, h.worst); seen = Math.min(seen, h.seen);
  }
  ok(ids.length === 3 && seen >= 1 && worst < 1e-4, `${name}: slides to three cuts and drags, taken in turn (${slides} slides, ${2 * slides} drags): the pattern is still the centred one slid through the middle, turned by nothing`, `(within ${worst.toExponential(1)}; its middle up to ${far.toFixed(2)} from where it was)`);
  ok(gap < 0.01, `${name}: and every slide ends with its cut through the middle`, `(${gap.toFixed(4)} off at most)`);
  await G.context().close();
}

import { section, ok, openBare, rest, state, waitFrames } from '../harness.mjs';
import { MENU_IDS } from '../helpers/print-menu.mjs';
import { contextOf, pick } from '../../lib/devices.mjs';

// Read the presented colour on the visible donut, independently of the menu and state.
// The supplied o uses a single lattice repeat. Plane has the figure's mint material.
async function material(page) {
  const png = await page.locator('#c3').screenshot({ scale: 'css' });
  return page.evaluate(async (data) => {
    const image = new Image();
    image.src = 'data:image/png;base64,' + data;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 120;
    const g = canvas.getContext('2d');
    g.drawImage(image, 0, 0, 120, 120);
    const pixels = g.getImageData(0, 0, 120, 120).data;
    let mint = 0, coloured = 0;
    for (let y = 24; y < 96; y++) for (let x = 15; x < 105; x++) {
      const i = 4 * (y*120+x), r = pixels[i], green = pixels[i+1], b = pixels[i+2];
      if (green > 100 && green-r > 30 && Math.abs(green-b) < 30) mint++;
      if (b - green > 38 || r - green > 38) coloured++;
    }
    return { mint, coloured };
  }, png.toString('base64'));
}

section('o inherits Layers on its torus and Plane leaves the flat print intact', async () => {
  const { ctx, page } = await openBare(contextOf(pick('pixel-10')[0]), 'k=o&print=weave&e=1.6_0.32&z=2.5&chart=riemann');
  try {
    const tap = async (sel) => { await page.tap(sel); await waitFrames(page, 5); };
    const menu = async () => {
      await tap('#print-pick');
      return page.evaluate(() => [...document.querySelectorAll('.print-opt')].filter(b => b.offsetWidth)
        .map(b => b.dataset.print + (b.getAttribute('aria-checked') === 'true' ? '*' : '')));
    };
    const choose = async k => tap('.print-opt[data-print="' + k + '"]');
    await rest(page);
    const flat = await menu();
    await tap('#print-pick'); await tap('#tab-surface'); await rest(page);
    const initial = await state(page), printed = await material(page), inherited = await menu();
    ok(initial.surfacePrint === 'weave' && printed.coloured > 60 && inherited.join() === [...flat,'plane'].join(),
      'a sheared o inherits Weave, visibly paints the donut and adds only Plane', JSON.stringify({flat, inherited, printed}));
    await choose('plane'); await rest(page);
    const plain = await state(page), unprinted = await material(page);
    ok(plain.surfacePrint === 'plane' && /coat=plane/.test(plain.address) && unprinted.mint > 700 && unprinted.coloured < 10,
      'Plane restores the unpainted donut and has a shareable address', JSON.stringify(unprinted));
    await page.reload(); await rest(page);
    const replay = await state(page);
    await tap('#tab-pattern');
    const back = await state(page), again = await menu();
    ok(replay.surfacePrint === 'plane' && !back.surfacePrint && back.print === initial.print && back.zoom === 2.5 &&
      back.chart === 'riemann' && again.join() === flat.join(), 'Plane reopens and returning to Pattern keeps the original print, chart and zoom');
    await tap('#print-pick'); await tap('#tab-surface');
    const bad = [];
    for (const k of MENU_IDS) {
      await menu(); await choose(k);
      const s = await state(page);
      if (s.surfacePrint !== s.print || ![k, ...(k === 'weave' ? ['kagome'] : [])].includes(s.print)) bad.push(k);
    }
    ok(!bad.length, 'all seven layer selections update the donut', bad.join());
    await page.evaluate(() => window.orbiflow.surfaceViews.set('figure'));
    const figure = await state(page);
    ok(!figure.surfacePrint && /sv=figure/.test(figure.address) && !(await page.locator('#print-pick').isVisible()),
      'an explicit figure remains available without the torus menu');
  } finally { await ctx.close(); }
});

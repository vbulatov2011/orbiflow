import path from 'node:path';
import { contextOf, pick as pickDevices } from '../../lib/devices.mjs';
import { here, section, errors, ok, openBare, state, rest } from '../harness.mjs';
import { CHART } from '../helpers/chart.mjs';
import { standHelpers } from '../helpers/stand-helpers.mjs';

section('his notes of Fri 11 Dec 2026, 16:38 and 18:24: the first view of each chart on a wide window: a round picture (a disc, a globe) stands clear of the card of controls; and opt=layout.bleed:0 gives the layout of before', async () => {
  const err0 = errors.length, { wide, phones, near, px, look } = standHelpers();
  // (every chart the page has, from the lists the page itself goes by; on the surfaces that have them)
  const { SPHERE_CENTRO_CHARTS, SPHERE_NONCENTRO_CHARTS } = await import(path.join(here, '..', 'src', 'sphere-chart.js')), { EUCLID_WALLPAPER_CHARTS, EUCLID_FRIEZE_CHARTS, EUCLID_ROSETTE_CHARTS } = await import(path.join(here, '..', 'src', 'euclid-chart.js'));
  const VIEWS = [['3333', CHART.CHARTS], ['532', SPHERE_NONCENTRO_CHARTS], ['*532', SPHERE_CENTRO_CHARTS], ['442', EUCLID_WALLPAPER_CHARTS], ['22i', EUCLID_FRIEZE_CHARTS], ['5.', EUCLID_ROSETTE_CHARTS]].flatMap(([sig, charts]) => charts.map((c) => [sig, c]));
  const bad = [], round = new Set(), seen = [];
  for (const device of wide('all')) {
    const { ctx: xc, page: P } = await openBare({ ...contextOf(device), colorScheme: 'dark' }, 'k=3333&chart=disc&print=chain&marks=0');
    for (const [sig, chart] of VIEWS) {
      await P.evaluate((h) => { location.hash = h; }, `k=${sig}&chart=${chart}&print=chain&marks=0`);
      await P.waitForFunction((c) => window.orbiflow.state().chart === c, chart, { timeout: 15000 }).catch(() => null);
      await rest(P);
      // (the page reads its picture back on white: where nothing is drawn it is white. A picture with something drawn
      // in all four corners of the window fills it, and has no edge for the card to hide)
      const g = await look(P), ink = await P.evaluate(() => {
        const sh = window.orbiflow.shot(), w = sh.w, d = sh.data, h = d.length / 4 / w, r = document.getElementById('c2').getBoundingClientRect(), k = r.width / w;
        const has = (x, y) => { const i = 4 * (y * w + x); return !(d[i] > 249 && d[i + 1] > 249 && d[i + 2] > 249); };
        let l = 1e9, t = 1e9, R = -1, b = -1;
        for (let y = 0; y < h; y += 3) for (let x = 0; x < w; x += 3) if (has(x, y)) { l = Math.min(l, x); R = Math.max(R, x); t = Math.min(t, y); b = Math.max(b, y); }
        return { fills: has(2, 2) && has(w - 3, 2) && has(2, h - 3) && has(w - 3, h - 3), l: r.left + l * k, t: r.top + t * k, r: r.left + R * k, b: r.top + b * k, data: null };
      });
      const st = await state(P);
      seen.push(`${device.id} ${sig} ${chart}`);
      if (st.chart !== chart) { bad.push(`${device.id}, ${sig}: asked for ${chart}, shows ${st.chart}`); continue; }
      if (!(g.card && Math.abs(g.pic.r - g.W) <= 1 && Math.abs(g.pic.b - g.H) <= 1)) { bad.push(`${device.id}, ${sig} ${chart}: the picture is ${px(g.pic)} in a window of ${g.W}×${g.H}${g.card ? '' : ', and there is no card'}`); continue; }
      if (ink.fills) continue;
      round.add(chart);
      // (the figure is a circle centred in the open space beside the controls card: its right edge and its nearest point clear the card)
      const openW = g.card.l, cx = (ink.l + ink.r) / 2, cy = (ink.t + ink.b) / 2, R = (ink.b - ink.t) / 2, x = Math.max(g.card.l, Math.min(g.card.r, cx)), y = Math.max(g.card.t, Math.min(g.card.b, cy)), gap = Math.hypot(x - cx, y - cy) - R;
      if (!(gap > 1 && ink.r <= openW + 2 && Math.abs(cx - openW / 2) < 4 && Math.abs(cy - g.H / 2) < 4 && R > 0.44 * Math.min(openW, g.H))) bad.push(`${device.id}, ${sig} ${chart}: a circle of ${R.toFixed(0)} px about ${cx.toFixed(0)}, ${cy.toFixed(0)} (openW ${openW.toFixed(0)}), ${gap.toFixed(1)} px from the card (${px(g.card)})`);
    }
    await xc.close();
  }
  ok(bad.length === 0 && seen.length === VIEWS.length * wide('all').length && ['disc', 'klein', 'globe', 'projdisc', 'lambert', 'proj', 'riemann'].every((c) => round.has(c)), 'the first view of every chart fills the window, and the round ones (the disc, Klein\'s, the globe, its projective and its equal-area disc, the projective one, the Riemann sphere) stand whole in the open space beside controls, clear of the card', bad.length ? bad.slice(0, 5).join('; ') : `(${seen.length} views; round: ${[...round].join(', ')})`);
  // ---- the option turned off: two thirds of the width on the laptop, the column beside the picture on the iPad
  const rows = [], sizes = [];
  for (const [id, want] of [['laptop', { l: 446, t: 107, r: 1244, b: 905 }], ['ipad-chrome', { l: 14, t: 8, r: 937, b: 886 }]]) {
    const device = pickDevices(id)[0], got = [];
    for (const o of ['', '&opt=layout.bleed:0']) { const { ctx: xc, page: P } = await openBare({ ...contextOf(device), colorScheme: 'dark' }, 'k=3333&chart=uhp&print=jets' + o); await rest(P); got.push(await look(P)); await xc.close(); }
    sizes.push(`${id}: ${px(got[1].pic)} → ${px(got[0].pic)}`);
    // (a browser whose scroll bars lie over the page has the 15 px that the others give them)
    const wide = { ...want, l: want.l + (id === 'laptop' ? 7.5 : 0), r: want.r + (id === 'laptop' ? 7.5 : 15) };
    if (!((near(got[1].pic, want, 2) || near(got[1].pic, wide, 2)) && !got[1].card && Math.abs(got[0].pic.r - got[0].W) <= 1 && Math.abs(got[0].pic.b - got[0].H) <= 1)) rows.push(`${id}: with the option off ${px(got[1].pic)}${got[1].card ? ', with a card' : ''}, where it was ${px(want)}; without it ${px(got[0].pic)}`);
  }
  ok(rows.length === 0, 'opt=layout.bleed:0 in the address gives the layouts of before, the laptop\'s and the iPad\'s, and without it the picture is the window', rows.length ? rows.join('; ') : `(${sizes.join('; ')})`);
  const other = [];
  for (const device of phones()) {
    const got = [];
    for (const o of ['', '&opt=layout.bleed:0']) { const { ctx: xc, page: P } = await openBare({ ...contextOf(device), colorScheme: 'dark' }, 'k=3333&chart=uhp&print=jets' + o); await rest(P); got.push(await look(P)); await xc.close(); }
    if (!(near(got[0].pic, got[1].pic) && near(got[0].field, got[1].field) && near(got[0].full, got[1].full) && !got[0].card)) other.push(`${device.id}: the picture ${px(got[0].pic)}, with the option off ${px(got[1].pic)}`);
  }
  ok(other.length === 0, 'on his phones the option changes nothing', other.join('; '));
  ok(errors.length === err0, 'no error was logged', errors.slice(err0, err0 + 3).join(' | '));
}, 60);

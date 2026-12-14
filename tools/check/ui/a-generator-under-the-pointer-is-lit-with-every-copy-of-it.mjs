import path from 'node:path';
import { contextOf, pick as pickDevices } from '../../lib/devices.mjs';
import { here, section, errors, ok, waitFrames, openBare, rest } from '../harness.mjs';

section('his notes of Sat 12 Dec 2026, 21:50 ("I also want to highlight all the copies of the generators") and 21:55 ("I just selected star three dot ... there\'s no mirrors being highlighted ... rosettes also need the generator highlighting implemented"): a generator under the pointer is lit with every copy of it in the picture, on every kind of surface', async () => {
  const err0 = errors.length;
  const desk = { ...contextOf(pickDevices('laptop')[0]), deviceScaleFactor: 1 };
  const { EUCLID_FRIEZES, EUCLID_WALLPAPERS } = await import(path.join(here, '..', 'src', 'euclidean.js'));
  /** Each row of the card with the pointer on it: what is drawn. */
  const rows = async (hash) => {
    const { ctx, page: P } = await openBare(desk, hash);
    await rest(P);
    await P.waitForFunction(() => !window.orbiflow.tc().info.wait, null, { timeout: 15000 }).catch(() => null);
    await P.evaluate(() => window.orbiflow.tcCard('color')); await waitFrames(P, 8);
    const out = [], n = await P.locator('#tc-pop .tc-gen').count();
    for (let i = 0; i < n; i++) {
      await P.hover(`#tc-pop .tc-gen[data-gen="${i}"] .tc-what`); await waitFrames(P, 5);
      out.push(await P.evaluate((i) => {
        const t = window.orbiflow.tc(), o = t.over, c = document.getElementById('tc-over'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
        let ink = 0;
        for (let j = 3; j < d.length; j += 4) if (d[j] > 40) ink++;
        const k = o.copies || {};
        return { what: t.card.gens[i].what, on: o.on, ink, copies: (k.lines || 0) + (k.marks || 0) + (k.ways || 0) + (k.horos || 0), lines: k.lines || 0, marks: k.marks || 0 };
      }, i));
    }
    await ctx.close();
    return out;
  };
  const said = (r) => r.map((x) => `${x.what} ${x.copies}`).join(', ');

  // ---- his two views
  const his = await rows('k=332&chart=lambert&print=clocks&marks=0&tc=t3.1.2&v=-0.1875718_0.0362422_-0.0813594_0.9782045&paused=1');
  ok(his.length === 2 && his.every((r) => r.on && r.what === '3-fold rotation' && r.marks === 3), 'on his 332, a third of a turn is lit with its three others: the four corners of the tetrahedron that the one generator turns about, and the four faces of the other', `(${said(his)})`);
  const star = await rows('k=*3.&print=clocks&marks=0');
  ok(star.length === 2 && star.every((r) => r.on && r.what === 'mirror' && r.lines === 2 && r.ink > 800), 'on ∗3• with the marks hidden, the mirror under the pointer is lit, and the two others with it', `(${said(star)}; ${star.map((r) => r.ink).join(' and ')} px of ink)`);

  // ---- how many there are is known for the mirrors of a rosette and of the sphere: all of them cross the picture
  // (∗n•: n mirrors, of one kind if n is odd and of two if it is even; ∗332: six of one kind; ∗432: three and six; ∗532:
  //  fifteen of one kind; ∗22n: the n upright ones as a rosette's, and the level one alone)
  const known = [['*2.', [0, 0]], ['*4.', [1, 1]], ['*5.', [4, 4]], ['*6.', [2, 2]], ['*332', [5, 5, 5]], ['*432', [2, 5, 5]], ['*532', [14, 14, 14]], ['*223', [0, 2, 2]], ['*224', [0, 1, 1]]];
  const wrong = [], told = [];
  for (const [sig, want] of known) {
    const r = await rows(`k=${sig}&print=clocks&marks=0`), got = r.map((x) => x.lines).sort((a, b) => a - b);
    told.push(`${sig}: ${got.join(' ')}`);
    if (!(r.every((x) => x.on && x.ink > 300) && got.join() === want.join())) wrong.push(`${sig}: ${got.join(' ')} other mirrors, not ${want.join(' ')}`);
  }
  ok(wrong.length === 0, 'the mirrors lit with one mirror are as many as the group has of its kind: on ∗2•, ∗4•, ∗5•, ∗6•, ∗332, ∗432, ∗532, ∗223 and ∗224', wrong.length ? wrong.join('; ') : `(${told.join('; ')})`);

  // ---- every frieze and every wallpaper group, and some of the hyperbolic plane: every generator is lit, with copies of
  // it wherever the picture has any (one mirror or glide along a frieze is the only one of its kind)
  const dark = [], alone = [], seen = [];
  for (const sig of EUCLID_FRIEZES.concat(EUCLID_WALLPAPERS, ['2222'], ['3333', '2223', '*237', '*23i', '3*4', 'oo'])) {
    const r = await rows(`k=${sig}&print=${sig.length % 2 ? 'clocks' : 'scrolls'}&marks=0`);
    seen.push(sig);
    if (!(r.length >= 1 && r.every((x) => x.on && x.ink > 60))) dark.push(`${sig}: ${said(r)}`);
    const single = { '*22i': 1, 'i*': 1, ix: 1 }[sig] || 0, lone = r.filter((x) => x.copies === 0).length;
    if (lone !== single) alone.push(`${sig}: ${lone} with no copy, not ${single} (${said(r)})`);
  }
  ok(dark.length === 0 && seen.length === 30, 'every generator of the seven friezes, the seventeen groups of the plane and six of the hyperbolic plane is lit over the picture', dark.length ? dark.join('; ') : `(${seen.length} surfaces)`);
  ok(alone.length === 0, 'and has copies of itself lit with it, but for the mirror along ∗22∞ and ∞∗ and the glide of ∞×, which are the only ones of their kind', alone.slice(0, 6).join('; '));
  ok(errors.length === err0, 'no error on the page through it', errors.slice(err0, err0 + 3).join(' | '));
}, 14);

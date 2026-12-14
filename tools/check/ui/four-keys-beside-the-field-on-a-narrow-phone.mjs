import { section, errors, ok, open, rest } from '../harness.mjs';

// ---- his note of Sat 5 Dec 2026, 15:14: "After the latest refactor, the, the, the layout selector is showing on iPad,
// but it's not fitting in on the phone. So there's only space for three buttons to make this, make the text box
// smaller". The chart's key, Play, the round arrow and the whole screen's key stand beside the field; the field was
// held at 110 px, and on a screen narrower than 334 px the fourth key went down to a line of its own. The field gives
// way to 90 px now: room for four signs and the book.
section('his note of Sat 5 Dec 2026, 15:14: four keys beside the field on a narrow phone', async () => {
  const err0 = errors.length;
  const rowOf = (pg) => pg.evaluate(() => {
    const box = (el) => { const r = el.getBoundingClientRect(), cs = getComputedStyle(el); return { x: r.left, y: r.top, w: r.width, h: r.height, shown: r.width > 0 && cs.display !== 'none' && cs.visibility !== 'hidden' }; };
    const seg = document.querySelector('#ctrl-bar .seg'), inp = document.getElementById('custom-in'), book = document.querySelector('#ctrl-bar .field-key');
    const keys = ['go2', 'reset2', 'full-btn'].map((id) => ({ id, ...box(document.getElementById(id)) }));
    const cs = getComputedStyle(inp);
    return { keys, field: box(document.querySelector('#ctrl-bar .custom-field')), seg: box(seg), fits: seg.scrollWidth <= seg.clientWidth + 0.5, right: seg.getBoundingClientRect().right, vw: innerWidth, wide: document.documentElement.scrollWidth, win: box(document.getElementById('win')), bar: box(document.querySelector('.win-bar')), info: box(document.getElementById('info-btn')), text: inp.clientWidth, need: (() => { const g = document.createElement('canvas').getContext('2d'); g.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`; return g.measureText('∗532').width; })(), book: book ? box(book) : null, value: inp.value };
  });
  const said = [];
  let good = true;
  for (const [w, h] of [[314, 680], [320, 720], [330, 700], [344, 880]]) {
    for (const sig of ['*532', '237']) {
      const { ctx, page: P } = await open({ viewport: { width: w, height: h }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }, 'k=' + sig, true, true);
      await rest(P);
      const r = await rowOf(P);
      const k = r.keys;
      const line = k.every((q, i) => q.shown && Math.abs(q.w - 46) < 0.6 && Math.abs(q.h - 46) < 0.6 && Math.abs(q.y - r.field.y) < 0.6 && q.x >= (i ? k[i - 1].x + k[i - 1].w : r.field.x + r.field.w) - 0.5);
      const why = [];
      if (!line) why.push('the keys are not in one line after the field');
      if (!r.fits || r.right > r.vw + 0.5 || r.wide > r.vw + 0.5) why.push(`the row runs off (to ${Math.round(r.right)} px, the page ${r.wide} px wide, of ${r.vw})`);
      if (!(r.seg.h < 50)) why.push(`the row is ${Math.round(r.seg.h)} px tall`);
      if (!(r.field.w >= 90)) why.push('the field is narrower than 90 px');
      if (!(r.text >= r.need)) why.push(`room for ${Math.round(r.text)} px of signs, and four need ${r.need.toFixed(1)}`);
      if (!(r.book && r.book.shown)) why.push('the book is not shown');
      if (!(r.win.y >= r.field.y + r.field.h)) why.push(`the picture's window begins at ${Math.round(r.win.y)} px`);
      if (why.length) { good = false; said.push(`${w} px, ${sig}: ${why.join(', ')}; keys ${JSON.stringify(k.map((q) => [q.id, Math.round(q.x), Math.round(q.y), Math.round(q.w)]))}, the field ${Math.round(r.field.w)} px`); }
      if (sig === '*532') said.push(`${w} px: the field ${Math.round(r.field.w)} px`);
      await ctx.close();
    }
  }
  ok(good, 'on a phone 314 to 344 px wide Play, the round arrow and the whole screen\'s key all stand beside the field, in one line, each 46 px square; the field has room (90 px at the least: four signs, and its book), and nothing runs off the screen: a sphere and a hyperbolic surface (his note of 15:14)', `(${said.filter((t) => /the field \d+ px$/.test(t)).join('; ')}${good ? '' : '; ' + said.filter((t) => !/the field \d+ px$/.test(t)).join('; ')})`);
  // (where there was room before, nothing has changed: the field is as wide as it was)
  {
    const got = [];
    for (const [w, h, want] of [[360, 740, 187], [390, 844, 214], [412, 915, 236]]) {
      const { ctx, page: P } = await open({ viewport: { width: w, height: h }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }, 'k=*532', true, true);
      await rest(P);
      const r = await rowOf(P);
      got.push([w, Math.round(r.field.w), want, r.seg.h < 50]);
      await ctx.close();
    }
    ok(got.every(([, fw, want, one]) => one && Math.abs(fw - want) <= 1), 'on a phone 360 px wide and wider the row is one line: the three keys beside the field, which has the room the chart\'s key left (51 px more than before)', `(${got.map(([w, fw]) => `${w} px: the field ${fw} px`).join('; ')})`);
  }
  // (and with the row in one line at 320 px, the picture and its bar no longer stand higher under the Surface: the ⓘ
  // is where it was on the screen)
  {
    const { ctx, page: P } = await open({ viewport: { width: 320, height: 720 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }, 'k=33333', true, true);
    await rest(P);
    const a = await rowOf(P);
    await P.tap('#tab-surface'); await rest(P);
    const b = await rowOf(P);
    await P.tap('#tab-pattern'); await rest(P);
    const c = await rowOf(P);
    ok(Math.abs(a.bar.y - b.bar.y) < 0.6 && Math.abs(a.info.x - b.info.x) < 0.6 && Math.abs(a.info.y - b.info.y) < 0.6 && Math.abs(a.info.y - c.info.y) < 0.6 && a.seg.h < 50 && b.seg.h < 50, 'at 320 px the Surface no longer stands higher than the Pattern (the keys\' row is one line under both), so the ⓘ does not move on the screen at a tap on a tab there either', `(the bar's top ${Math.round(a.bar.y)} px under the Pattern and ${Math.round(b.bar.y)} px under the Surface; the ⓘ at ${Math.round(a.info.x)}, ${Math.round(a.info.y)} and ${Math.round(b.info.x)}, ${Math.round(b.info.y)})`);
    await ctx.close();
  }
  ok(errors.length === err0, 'no error on the page through all of it', errors.slice(err0, err0 + 4).join(' | '));
}, 10);

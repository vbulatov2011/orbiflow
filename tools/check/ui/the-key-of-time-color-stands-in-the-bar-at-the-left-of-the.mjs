import path from 'node:path';
import { contextOf, pick as pickDevices } from '../../lib/devices.mjs';
import { here, section, errors, ok, waitFrames, openBare, mainTab, rest } from '../harness.mjs';

section('his note of Sat 12 Dec 2026, 21:31 ("it should show up, as another button. maybe show up to the left of the layer and use a single icon"): the key of Time + Color stands in the bar, at the left of the key of the prints, under every print that takes an assignment and under no other, at each of his screens; its card lies over none of the bar\'s keys where the window is wide, and the key shuts it again', async () => {
  const err0 = errors.length, { takesTc } = await import(path.join(here, '..', 'src', 'motifs.js'));
  const look = (pg) => pg.evaluate(() => {
    const box = (e) => { const r = e.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height }; };
    const up = (e) => { const r = e.getBoundingClientRect(), cs = getComputedStyle(e); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none'; };
    const top = (e) => { const r = e.getBoundingClientRect(), h = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !!h && (h === e || e.contains(h)); };
    const k = document.getElementById('print-tc'), p = document.getElementById('print-pick'), pop = document.getElementById('tc-pop');
    const keys = [...document.querySelectorAll('.win-bar .btn-icon')].filter(up), all = [...document.querySelectorAll('.win-bar .tab, .win-bar .btn-icon')].filter(up), open = !pop.hidden, q = box(pop);
    return { print: window.orbiflow.state().print, there: up(k), hit: up(k) && top(k), key: box(k), pick: box(p), next: keys[keys.indexOf(k) + 1] === p, drawings: k.querySelectorAll('svg').length, words: k.textContent.trim(), name: k.getAttribute('aria-label') || '', title: k.title,
      over: document.documentElement.scrollWidth - window.innerWidth, open, said: k.getAttribute('aria-expanded'), inside: q.l >= 0 && q.t >= 0 && q.r <= innerWidth + 0.5 && q.b <= innerHeight + 0.5, pop: q,
      covered: open ? all.filter((e) => { const a = box(e); return a.l < q.r && a.r > q.l && a.t < q.b && a.b > q.t; }).map((e) => e.id || 'tab') : [], wide: innerWidth > 700 };
  });
  const bad = [], cards = [], places = [];
  let stood = 0, gone = 0, opened = 0;
  for (const device of pickDevices('all')) {
    const { ctx, page: P } = await openBare(contextOf(device), 'k=*632&print=jets');
    await rest(P);
    const prints = await P.evaluate(() => [...document.querySelectorAll('#print-menu .print-opt')].map((b) => b.dataset.print));
    for (const pr of prints) {
      await P.evaluate((k) => window.orbiflow.setPrint(k), pr); await waitFrames(P, 3);
      const g = await look(P), timed = pr !== 'scrolls';
      const well = takesTc(pr)
        ? g.there && g.hit && g.next && g.drawings === 1 && g.words === '' && g.name === (timed ? 'Time + Color' : 'Color') && g.title === g.name && Math.abs(g.key.t - g.pick.t) < 0.6 && Math.abs(g.key.h - g.pick.h) < 0.6 && g.key.w >= 37.5 && g.pick.l - g.key.r >= -0.5 && g.pick.l - g.key.r < 12
        : !g.there;
      if (!well || g.over > 0) bad.push(`${device.id} ${pr}: ${g.there ? `there, reached ${g.hit}, next to the prints' key ${g.next}, ${g.drawings} drawings, "${g.words}", named "${g.name}", ${Math.round(g.key.w)} by ${Math.round(g.key.h)} px, ${(g.pick.l - g.key.r).toFixed(1)} px from it` : 'not there'}${g.over > 0 ? `, the page ${g.over} px too wide` : ''}`);
      if (takesTc(pr)) stood++; else gone++;
      if (!takesTc(pr)) continue;
      // (its card, by the key: whole in the window, over no key of the bar where the window is wide; shut by the key, or by its cross where the sheet of a phone lies over the bar)
      await P.click('#print-tc'); await waitFrames(P, 4);
      const c = await look(P);
      await P.click(c.covered.includes('print-tc') ? '#tc-close' : '#print-tc'); await waitFrames(P, 4);
      const d = await look(P);
      opened++;
      if (!(c.open && c.said === 'true' && c.inside && (!c.wide || c.covered.length === 0) && !d.open && d.said === 'false')) cards.push(`${device.id} ${pr}: open ${c.open}, inside ${c.inside}, over ${c.covered.join(' ') || 'no key'} (${Math.round(c.pop.l)}, ${Math.round(c.pop.t)} to ${Math.round(c.pop.r)}, ${Math.round(c.pop.b)}); then open ${d.open}`);
      if (pr === 'jets') places.push(`${device.id} ${Math.round(c.pop.l)},${Math.round(c.pop.t)}`);
    }
    await ctx.close();
  }
  ok(bad.length === 0 && stood >= 36 && gone >= 45, 'under the Jets, the Clocks, the Scrolls and Draw one drawing with no words stands at the left of the key of the prints, next to it and as large, under the finger and inside the window; under the other prints there is none; on the laptop, the iPad and both phones, in their own windows and in Spacesheep\'s frame',
    bad.length ? bad.slice(0, 6).join('; ') : `(${stood} views with it, ${gone} without)`);
  ok(cards.length === 0 && opened >= 36, 'a press on it opens the card, whole in the window, and where the window is wide over none of the bar\'s keys; a second press shuts it (on a phone, where the sheet may lie over the bar, its cross)',
    cards.length ? cards.slice(0, 6).join('; ') : `(${opened} times; the card's corner under the Jets: ${places.join('; ')})`);
  // (the Surface has no such key, and the card goes with the pattern it is about)
  {
    const { ctx, page: P } = await openBare(contextOf(pickDevices('pixel-10')[0]), 'k=*632&print=clocks');
    await rest(P);
    await P.evaluate(() => window.orbiflow.tcCard('time')); await waitFrames(P, 4);
    const a = await look(P);
    await mainTab(P, 'surface'); await rest(P);
    const b = await look(P);
    await mainTab(P, 'pattern'); await rest(P);
    const c = await look(P);
    ok(a.open && !b.open && !b.there && !c.open && c.there, 'with the Surface in front on a phone there is neither the key nor the card; back on the Pattern the key is there again', `(the card open ${a.open}, then ${b.open}; the key ${b.there}, then ${c.there})`);
    await ctx.close();
  }
  ok(errors.length === err0, 'no error on the page through it', errors.slice(err0, err0 + 3).join(' | '));
}, 12);

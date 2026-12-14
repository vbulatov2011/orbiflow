import { contextOf, pick as pickDevices } from '../../lib/devices.mjs';
import { section, errors, ok, waitFrames, aboutRest, openBare, state, rest } from '../harness.mjs';
import { standHelpers } from '../helpers/stand-helpers.mjs';

// ---- a bad orbifold says nothing under the field. His note of Sun 13 Dec 2026, 08:45 (n-1213-084542), at `2` on the
// laptop: "right now when I enter two, there is an extra, menu that pops up below which says, 'Try a valid neighbor.'
// ... basically, when I enter two, below it says, 'Teardrop two, closing the two-sheeted cover on the order to point.'
// so this is unnecessary information. I, I don't need that completion. Keep it minimal."
// Until then the page's own line, which no other surface shows while the scissors are off, stood under the keys for a
// bad orbifold: its name, why it has no geometry, and a key for each sound surface near it. The class (principle 0):
// every kind of bad orbifold the page knows (a lone cone point, two unlike ones, a lone cusp, a cone point with a cusp,
// and each of those four on a mirror); at each of his screens, in the window and in Spacesheep's frame; while the field
// still has the keyboard, as he saw it, and after it is left; typed, and opened by its address. The keys of the
// neighbours are not lost: they are in the surface's (i) card, where the mathematics lives (principle 9), and open.
section('his note of Sun 13 Dec 2026, 08:45: a bad orbifold shows nothing under the field, no paragraph and no keys of its neighbours, which its (i) card has', async () => {
  const err0 = errors.length, { look, near, px } = standHelpers();
  const BAD = ['2', '5', '23', 'i', '3i', '*3', '*23', '*i', '*2i'];
  /** What stands under the keys: the page's own line and its bench, and any key of a neighbour outside the (i) card. */
  const under = (pg) => pg.evaluate(() => {
    const q = (x) => document.querySelector(x), shown = (el) => !!el && el.getClientRects().length > 0 && el.checkVisibility({ opacityProperty: true, visibilityProperty: true });
    const st = q('#status'), s = window.orbiflow.state();
    return { kind: s.kind, sig: s.sig, dec: s.dec, bench: getComputedStyle(q('#bench')).display, line: shown(st) ? st.innerText.trim() : '', said: st.innerText.trim(),
      keys: [...document.querySelectorAll('.try-btn')].filter((b) => !b.closest('#about') && shown(b)).length, pop: q('#custom-pop').hidden ? '' : q('#custom-pop').textContent.trim() };
  });
  const bad = [];
  let n = 0;
  for (const device of pickDevices('all')) {
    const { ctx: xc, page: P } = await openBare({ ...contextOf(device), colorScheme: 'dark' }, 'k=3333&print=jets');
    await rest(P); await P.waitForFunction(() => performance.now() > 1200);
    const sound = await look(P);
    for (const sig of BAD) {
      // typed, the field still in hand (where he saw the paragraph), and then left
      await P.focus('#custom-in'); await P.fill('#custom-in', sig); await waitFrames(P, 4);
      const a = await under(P), la = await look(P);
      await P.evaluate(() => document.getElementById('custom-in').blur()); await waitFrames(P, 3); await rest(P);
      const b = await under(P), lb = await look(P);
      n++;
      for (const [when, u, l] of [['typed', a, la], ['the field left', b, lb]]) {
        const why = [];
        if (u.kind !== 'B') why.push(`the page has ${u.sig}, of kind ${u.kind}`);
        if (u.dec) why.push('the scissors are on');
        if (u.bench !== 'none') why.push(`the bench is laid out (${u.bench})`);
        if (u.line) why.push(`under the keys: "${u.line.slice(0, 60)}"`);
        if (u.keys) why.push(`${u.keys} keys of neighbours outside the (i) card`);
        if (u.pop) why.push(`the field's own line says "${u.pop.slice(0, 40)}"`);
        if (!/^[^.]{3,40}\.$/.test(u.said)) why.push(`the line a reader hears is not its name alone: "${u.said.slice(0, 60)}"`);
        if (sound.card && !(l.card && Math.abs(l.card.b - sound.card.b) <= 1)) why.push(`the card ends at ${l.card ? Math.round(l.card.b) : 'none'}, a sound surface's at ${Math.round(sound.card.b)}`);
        if (!near(l.pic, sound.pic)) why.push(`the picture is ${px(l.pic)}, a sound surface's ${px(sound.pic)}`);
        if (l.sideways > 0) why.push(`the page runs ${l.sideways} px off the side`);
        if (why.length) bad.push(`${device.id}, ${sig}, ${when}: ${why.join('; ')}`);
      }
    }
    await xc.close();
  }
  ok(bad.length === 0 && n === BAD.length * pickDevices('all').length, 'each of the nine kinds of bad orbifold, typed at each of his nine screens: while the field has the keyboard and after it is left nothing stands under the keys (no line of the page, no bench, no key of a neighbour), the card and the picture are a sound surface\'s, and the line a reader hears is the surface\'s name alone', bad.length ? `${bad.length}: ${bad.slice(0, 4).join(' | ')}` : `(${n} surfaces typed)`);

  // opened by its address, at the laptop and at his phone; and what the (i) card then offers
  const byAddress = [];
  let m = 0, opened = 0;
  for (const device of pickDevices('laptop,pixel-10')) {
    for (const sig of BAD) {
      const { ctx: xc, page: P } = await openBare({ ...contextOf(device), colorScheme: 'dark' }, 'k=' + sig);
      await rest(P);
      const u = await under(P);
      m++;
      if (u.kind !== 'B' || u.bench !== 'none' || u.line || u.keys) byAddress.push(`${device.id}, ${sig}: kind ${u.kind}, bench ${u.bench}${u.line ? `, "${u.line.slice(0, 50)}"` : ''}${u.keys ? `, ${u.keys} keys` : ''}`);
      if (device.id === 'laptop') {
        await P.click('#info-btn'); await P.waitForFunction(() => window.orbiflow.state().info === true, null, { timeout: 8000 }).catch(() => null); await aboutRest(P);
        const offered = await P.evaluate(() => [...document.querySelectorAll('#about .ab-tries .try-btn')].map((k) => k.textContent.trim()));
        if (offered.length) { await P.click('#about .ab-tries .try-btn'); await P.waitForFunction(() => window.orbiflow.state().kind !== 'B', null, { timeout: 15000 }).catch(() => null); await rest(P); }
        const after = await state(P);
        if (offered.length >= 2 && after.kind !== 'B') opened++; else byAddress.push(`${sig}: its (i) card offers ${offered.join(' ') || 'nothing'}, and the first key gave ${after.sig} (${after.kind})`);
      }
      await xc.close();
    }
  }
  ok(byAddress.length === 0 && m === 2 * BAD.length && opened === BAD.length, 'opened by its address, at the laptop and at his phone, each shows nothing under the keys either; and its (i) card names two or more sound surfaces near it, the first of which opens at a press', byAddress.length ? `${byAddress.length}: ${byAddress.slice(0, 4).join(' | ')}` : `(${m} addresses; ${opened} cards)`);
  ok(errors.length === err0, 'no error was logged', errors.slice(err0, err0 + 3).join(' | '));
}, 20);

import { section, ok, waitFrames, open, rest } from '../harness.mjs';
import { GV_PHONE } from '../helpers/gv-phone.mjs';

section('his notes of Mon 7 Dec 2026, 10:46 and 11:40: Unfold\'s key at the lower right, its strip\'s keys at the left, no key back', async () => {
  const geo = (pg) => pg.evaluate(() => {
    const el = (id) => document.getElementById(id), g = el('stage3').getBoundingClientRect();
    const box = (id) => { const e = el(id); if (!e || e.hidden || getComputedStyle(e).display === 'none') return null; const r = e.getBoundingClientRect(); if (!(r.width > 0)) return null; const h = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return { l: r.left - g.left, t: r.top - g.top, r: g.right - r.right, b: g.bottom - r.bottom, w: r.width, h: r.height, hit: !!h && (h === e || e.contains(h)) }; };
    const pop = el('unf-pop');
    return { unf: box('unf-open'), zip: box('zip-open'), next: box('unf-next'), help: box('unf-help'), rail: box('unf-scrub'), nav: box('unf-nav'), znav: box('zip-nav'), fold: !!el('unf-fold'), note: pop.textContent.replace(/\s+/g, ' '), vw: innerWidth };
  });
  for (const [what, view] of [['a phone', GV_PHONE], ['a desk', { width: 1280, height: 860 }]]) {
    const { ctx: xc, page: P } = await open(view, 'k=333&tab=surface', true, true);
    await rest(P);
    let g = await geo(P);
    ok(g.unf && g.unf.hit && g.unf.r < 12 && g.unf.b < 12 && g.unf.w >= 36 && g.unf.h >= 36 && g.zip && g.zip.l < 12 && Math.abs(g.zip.b - g.unf.b) < 1.5, `on ${what} the Unfold key stands at the Surface\'s lower right, level with the zipper at the lower left ("so that I can [reach] it on the phone")`, `(${g.unf ? Math.round(g.unf.r) + ' px from the right, ' + Math.round(g.unf.b) + ' from the foot, ' + Math.round(g.unf.w) + ' px' : 'not there'})`);
    await P.evaluate(() => window.orbiflow.unfold.open(0.5)); await P.waitForFunction(() => window.orbiflow.unfold.state().open); await waitFrames(P, 3);
    g = await geo(P);
    ok(!g.fold && g.next && g.help && g.rail && g.next.hit && g.help.hit && g.next.l + g.next.w <= g.rail.l + 1 && g.rail.l + g.rail.w <= g.help.l + 1 && g.next.l < 0.25 * g.vw + 60 && !g.zip && g.next.l >= 0 && g.next.l < 14, `open: the key on is at the strip\'s left, the rail after it and the question mark at its right (his note of Sat 12 Dec 2026, 17:23), and there is no key back ("only have controls on the left ... I don\'t need a reverse play button"); the zipper\'s key is away while the scroll is open, and the keys start where it stood (his note of Tue 8 Dec 2026, 14:29)`, `(keys at ${g.next ? Math.round(g.next.l) : '-'} and ${g.help ? Math.round(g.help.l) : '-'} px, the rail from ${g.rail ? Math.round(g.rail.l) : '-'})`);
    ok(g.unf && g.unf.hit && g.rail.l + g.rail.w <= g.unf.l + 1 && g.rail.w >= 100, 'the rail ends short of the Unfold key, which a press still reaches (it closes the view), and keeps a length worth dragging', `(the rail ${g.rail ? Math.round(g.rail.w) : 0} px)`);
    ok(!/key back|◀/.test(g.note) && /The rail goes back/.test(g.note), 'the note under the question mark speaks of no key back: the rail goes back');
    // (the way back, by the rail alone)
    await P.evaluate(() => window.orbiflow.unfold.to(1)); await waitFrames(P, 3);
    const rb = await P.evaluate(() => { const b = document.getElementById('unf-scrub').getBoundingClientRect(); return { l: b.left, r: b.right, y: b.top + b.height / 2 }; });
    await P.mouse.move(rb.r - 9, rb.y); await P.mouse.down(); for (let k = 1; k <= 10; k++) { await P.mouse.move(rb.r - 9 - (rb.r - rb.l + 20) * k / 10, rb.y); await waitFrames(P, 1); } await P.mouse.up(); await waitFrames(P, 4);
    const u = await P.evaluate(() => window.orbiflow.unfold.state());
    ok(u.open && u.j === 0 && u.stop === 'surface' && u.next === 'Unfold' && !u.nextQuiet, 'a drag of the rail from the pattern to its left end is the way back: the surface again, and the key says Unfold', `(at ${u.j})`);
    await P.click('#unf-open'); await P.waitForFunction(() => !window.orbiflow.unfold.state().open); await waitFrames(P, 3);
    await P.click('#zip-open'); await P.waitForFunction(() => { const z = window.orbiflow.zip.state(); return z.open && z.drawn && !z.busy; }); await waitFrames(P, 2);
    g = await geo(P);
    ok(g.znav && g.unf && g.unf.hit && g.znav.l + g.znav.w <= g.unf.l + 1, 'Zip it up\'s strip ends short of the Unfold key too', `(the strip to ${g.znav ? Math.round(g.znav.l + g.znav.w) : '-'}, the key from ${g.unf ? Math.round(g.unf.l) : '-'})`);
    await xc.close();
  }
  { // (a surface with no unfolding. Until Fri 11 Dec 2026 it had no key, and the zipper's strip had the whole foot.
    // Since then the key is there, gray, and says why (principle 6: no dead press; his ask of that day, "try to
    // find add unfolding animations to the missing categories", and the audit beside it): the strip ends short of
    // it, as it does of a key that acts. A torus with a mirror: o33, which stood here, has an unfolding since Wed 9 Dec 2026)
    const { ctx: xc, page: P } = await open(GV_PHONE, 'k=o*&tab=surface', true, true);
    await rest(P);
    await P.click('#zip-open'); await P.waitForFunction(() => { const z = window.orbiflow.zip.state(); return z.open && z.drawn && !z.busy; }); await waitFrames(P, 2);
    const g = await geo(P), gray = await P.evaluate(() => { const b = document.getElementById('unf-open'); return { none: b.dataset.none, off: b.getAttribute('aria-disabled'), why: b.dataset.why || '' }; });
    ok(g.unf && g.unf.hit && gray.none === '1' && gray.off === 'true' && gray.why.length > 0 && g.znav && g.znav.l + g.znav.w <= g.unf.l + 1, 'on a surface that has no unfolding the key is there all the same, gray, with its reason, and the zipper\'s strip ends short of it as it does of a key that acts', `(the strip to ${g.znav ? Math.round(g.znav.l + g.znav.w) : '-'}, the key from ${g.unf ? Math.round(g.unf.l) : '-'}; "${gray.why}")`);
    await xc.close();
  }
}, 6);

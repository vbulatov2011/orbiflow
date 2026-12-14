import { section, errors, ok, waitFrames, open, state, mainTab, scissors, rest } from '../harness.mjs';
import { toyHelpers } from '../helpers/toy-helpers.mjs';

// ---- the cuts' tabs (his notes of Sun 6 Dec 2026, 15:40 and 16:58). "Right now, the horizontal tabs I use to switch
// between cuts. One of them specifies, uh, what cut it is ... one of the tabs is really large because it lists the
// whole centers we're cutting. I think the tabs should be uniform in size ... Maybe, maybe just use colors like two
// dots. If I have like an orange and a purple corner, maybe have, uh, orange and purple dots on the tab, but the tab
// should be the same size. I don't need this whole specification of the names, the labels"; and "I just did a cut on
// the 3333 group, and, um, it doesn't fit on a page. Like the twist dialog is below. Um, and they have some text
// which is unnecessary. It says, every piece is a pair of pants, cut, length, twist. It says the pattern has not
// moved ... Make this interface, the cut interface more minimalistic."
//   Every cut's head is its number and a dot for each feature it goes round, in the feature's colour; the names are
// what the head is called (a screen reader, a pointer held over it). Where the cuts are tabs, every tab is as wide
// as every other. A phone whose scissors are on has the page on one screen, as an address with toy=1 has it
// anywhere: the picture, the features, the tabs and the open cut's two sliders. The words he named are not said.
section('his notes of Sun 6 Dec 2026, 15:40 and 16:58: the cuts are tabs of one size, each its number and its dots; a phone that cuts has the page on one screen; the words he named are gone', async () => {
  const err0 = errors.length;
  const phone = (w, h) => ({ viewport: { width: w, height: h }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const { addBand } = toyHelpers();
  const R = (v) => Math.round(v);
  /** The page as it lies: the picture, the cuts' box, every cut's head with its dots, the open cut's rows and keys, what the page says. */
  const look = (pg) => pg.evaluate(() => {
    const box = (e) => { if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height, r: r.right, b: r.bottom }; };
    const vis = (e) => !!e && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden';
    const s = window.orbiflow.state(), de = document.documentElement, app = document.querySelector('.app'), cardsEl = document.getElementById('cards');
    const bandEl = document.querySelector('body > [data-ss-colophon]');
    const feats = [...document.querySelectorAll('#feats .feat:not([data-cut])')].map((b) => ({ key: b.dataset.key, name: b.textContent.trim(), color: getComputedStyle(b).color }));
    const cards = [...document.querySelectorAll('#cards .card')].map((c) => {
      const pick = c.querySelector('.card-pick'), dots = [...pick.querySelectorAll('.dots > i')];
      return { id: Number(c.dataset.cut), open: c.dataset.open === '1', tab: box(pick), top: box(c.querySelector('.no')).y, says: pick.textContent.replace(/\s+/g, ' ').trim(), called: pick.getAttribute('aria-label') || '', title: pick.title,
        dots: dots.map((i) => getComputedStyle(i).backgroundColor), dotW: dots.map((i) => i.getBoundingClientRect().width), names: vis(c.querySelector('.parts')) || vis(c.querySelector('.kind')),
        rows: [...c.querySelectorAll('.row')].filter(vis).map(box), show: vis(c.querySelector('.show')) ? box(c.querySelector('.show')) : null, join: vis(c.querySelector('.join')) ? box(c.querySelector('.join')) : null, ground: getComputedStyle(pick).backgroundColor };
    });
    return { toy: s.toy, cls: de.classList.contains('toy'), dec: s.dec, address: s.address, cuts: s.cuts.length, open: s.open, vw: innerWidth, vh: innerHeight, dh: de.scrollHeight, dw: de.scrollWidth, y: scrollY, appScrolls: app.scrollHeight > app.clientHeight + 0.5,
      foot: bandEl ? bandEl.getBoundingClientRect().top : innerHeight, slot: box(document.getElementById('slot-main')), box: vis(cardsEl) ? box(cardsEl) : null, feats, cards,
      status: (document.getElementById('status').textContent || '').trim(), sub: (document.getElementById('sub3').textContent || '').trim(), boxSays: vis(cardsEl) ? cardsEl.innerText.replace(/\s+/g, ' ').trim() : '' };
  });
  const same = (a, b) => !!a && !!b && Math.abs(a.x - b.x) < 0.6 && Math.abs(a.y - b.y) < 0.6 && Math.abs(a.w - b.w) < 0.6 && Math.abs(a.h - b.h) < 0.6;
  const oneScreen = (g) => g.dh <= g.vh + 0.5 && g.dw <= g.vw + 0.5 && !g.appScrolls && g.y === 0;
  /** The colours of these features' chips, sorted; and a tab's dots, sorted (which dot stands first is not what is asked). */
  const colours = (g, names) => names.map((n) => (g.feats.find((f) => f.name === n) || {}).color || 'no ' + n).sort().join(' ');
  const dotsOf = (c) => [...c.dots].sort().join(' ');
  const px = (b) => (b ? `${R(b.w)} × ${R(b.h)} px at ${R(b.x)}, ${R(b.y)}` : 'not shown');
  // (the scissors' key: on a phone it stands in the Surface's bar, and in the pattern's too while the cutting is on.
  // The shared helper goes to the Surface for the press and comes back)
  const snip = async (pg, on) => { await scissors(pg, 'tap'); await pg.waitForFunction((on) => window.orbiflow.state().dec === on, on); await rest(pg); await waitFrames(pg, 3); };
  /** Tap the first two features that can still be cut round, then Cut. */
  const cutNext = async (pg) => {
    const n = (await state(pg)).cuts.length;
    const keys = await pg.evaluate(() => [...document.querySelectorAll('#feats .feat')].filter((b) => !b.dataset.inside).slice(0, 2).map((b) => b.dataset.key));
    for (const k of keys) await pg.evaluate((k) => document.querySelector(`#feats .feat[data-key="${k}"]`).click(), k);
    await pg.waitForFunction(() => window.orbiflow.state().canCut, null, { timeout: 8000 }).catch(() => null);
    await pg.tap('#cut');
    await pg.waitForFunction((n) => window.orbiflow.state().cuts.length === n + 1, n, { timeout: 15000 }).catch(() => null);
    await rest(pg); await waitFrames(pg, 3);
  };
  // (what the page said of a cut until that day, in the line under the features and in what it says)
  const WORDS = /every piece|pairs? of pants|has not moved|afresh|coordinates|\blength\b|\btwist\b/i;
  // (a name in letters, or the bar between a cut's two sides)
  const NAMED = /[P-Z]\d|\||handle|funnel|mirror/;

  // -- 16:58: 3333 cut once on his phone
  {
    const { ctx, page: P } = await open(phone(448, 875), 'k=3333', true, true);
    await rest(P);
    const off = await look(P);
    // (the scissors are pressed in the Surface's bar, where they stand on a phone: the figure is what he looks at then)
    await mainTab(P, 'surface'); await rest(P); await waitFrames(P, 3);
    const offS = await look(P);
    await P.tap('#dec'); await P.waitForFunction(() => window.orbiflow.state().dec === true); await rest(P); await waitFrames(P, 3);
    const onS = await look(P);
    await mainTab(P, 'pattern'); await rest(P); await waitFrames(P, 3);
    const on = await look(P);
    ok(!off.toy && !off.cls && !off.box && !offS.toy && onS.toy && onS.cls && !!onS.box && oneScreen(onS) && same(onS.slot, offS.slot) && on.toy && on.cls && !!on.box && oneScreen(on) && same(on.slot, off.slot) && !/toy/.test(on.address + onS.address + off.address),
      'a phone (448 × 875) whose scissors are pressed, in the Surface\'s bar where they stand, has the page on one screen, laid out as an address with toy=1 lays it out: nothing scrolls, the figure stands where it stood and is as large, and so does the pattern under its tab; the address says nothing of a toy',
      `(the figure ${px(offS.slot)} before, ${px(onS.slot)} with the scissors on; the pattern ${px(off.slot)} and ${px(on.slot)}; the page ${on.dw} × ${on.dh} px; ${on.address})`);
    await cutNext(P);
    const c1 = await look(P), rows = c1.cards.length ? c1.cards[0].rows : [];
    ok(c1.cuts === 1 && rows.length === 2 && rows.every((r) => r.y >= c1.slot.b - 0.5 && r.b <= c1.vh + 0.5) && oneScreen(c1) && same(c1.slot, off.slot),
      '3333 cut once there ("it doesn\'t fit on a page. Like the twist dialog is below"): the picture, the cut\'s Length and its Twist are on the one screen together, and the picture has given nothing up for them',
      `(the picture ${px(c1.slot)}; the Length from ${rows[0] ? R(rows[0].y) : '?'} px, the Twist to ${rows[1] ? R(rows[1].b) : '?'} px of ${c1.vh})`);
    ok(c1.status === '' && c1.sub === '' && !WORDS.test(c1.status + ' ' + c1.sub) && !NAMED.test(c1.boxSays),
      'and the page says nothing about the cut it has made ("they have some text which is unnecessary. It says, every piece is a pair of pants, cut, length, twist. It says the pattern has not moved"): the line under the features is empty, and so is what the page says; the cuts\' box names nothing',
      `(the line: "${c1.sub}"; the page says: "${c1.status}"; the cuts' box: "${c1.boxSays}")`);
    // (with the band Spacesheep's viewer puts at the foot of a framed page, 50 px: the picture gives way, nothing else)
    await addBand(P); await rest(P); await waitFrames(P, 4);
    const b1 = await look(P), brows = b1.cards.length ? b1.cards[0].rows : [];
    ok(b1.toy && b1.foot < b1.vh - 49 && brows.length === 2 && brows.every((r) => r.b <= b1.foot + 0.5) && b1.box.b <= b1.foot + 0.5 && oneScreen(b1) && Math.abs(b1.slot.w - off.slot.w) < 0.6 && b1.slot.h < off.slot.h - 5 && b1.slot.h > 300,
      'framed by Spacesheep\'s viewer, whose band takes 50 px at the foot: the cut\'s two sliders end above the band, and the picture is what gives way, by what the screen lacks and no more',
      `(the band from ${R(b1.foot)} px; the Twist to ${brows[1] ? R(brows[1].b) : '?'}; the picture ${px(b1.slot)}, from ${px(off.slot)})`);
    await snip(P, false);
    const back = await look(P);
    ok(!back.toy && !back.cls && !back.box && !/toy/.test(back.address), 'the scissors let go: the phone has the page it had before, and the address still says nothing of a toy', `(${back.address})`);
    await ctx.close();
  }

  // -- 15:40: three cuts of 222222, as tabs on the phone
  let adr3 = '', phoneDots = [];
  {
    const { ctx, page: P } = await open(phone(448, 875), 'k=222222', true, true);
    await rest(P);
    const off = await look(P);
    await snip(P, true);
    const paint = (await look(P)).feats;      // (every feature's colour, read while no chip is chosen)
    await cutNext(P);
    const t1 = await look(P), a = t1.cards[0] || { dots: [], dotW: [], tab: {} };
    ok(t1.cuts === 1 && a.says === '1' && !a.names && a.dots.length === 2 && dotsOf(a) === colours({ feats: paint }, ['P2', 'Q2']) && a.dots[0] !== a.dots[1] && a.dotW.every((w) => w >= 8 && w <= 12),
      'a cut round P2 and Q2: its tab is its number and two dots, in the colours of P2 and Q2 ("If I have like an orange and a purple corner, maybe have, uh, orange and purple dots on the tab"), and no name stands on it',
      `(the tab reads "${a.says}"; its dots ${a.dots.join(' ')}; P2 and Q2 are ${colours({ feats: paint }, ['P2', 'Q2'])})`);
    ok(a.called === 'Cut 1: P2 Q2 | R2 S2 T2 U2' && a.title.startsWith('Cut 1: P2 Q2 | R2 S2 T2 U2.'),
      'the names are what the tab is called, for a screen reader and for a pointer held over it', `("${a.called}"; "${a.title}")`);
    await cutNext(P); await cutNext(P);
    const t3 = await look(P), tabs = t3.cards.map((c) => c.tab), last = t3.cards[t3.cards.length - 1] || {};
    const ws = tabs.map((t) => t.w), hs = tabs.map((t) => t.h);
    ok(t3.cuts === 3 && Math.max(...ws) - Math.min(...ws) < 0.6 && Math.max(...hs) - Math.min(...hs) < 0.6 && ws[0] >= 48 && ws[0] <= 64.5 && new Set(tabs.map((t) => R(t.y))).size === 1 && t3.cards.map((c) => c.says).join() === '1,2,3' && t3.cards.every((c) => !c.names),
      'three cuts: three tabs side by side on one line, every one as wide and as tall as every other ("one of the tabs is really large because it lists the whole centers we\'re cutting. I think the tabs should be uniform in size"), each its number and its dots',
      `(the tabs ${ws.map((w) => R(w)).join(', ')} px wide, ${R(hs[0])} tall; they read ${t3.cards.map((c) => '"' + c.says + '"').join(' ')})`);
    phoneDots = t3.cards.map(dotsOf);
    ok(phoneDots.join(' | ') === [['P2', 'Q2'], ['R2', 'S2'], ['T2', 'U2']].map((n) => colours({ feats: paint }, n)).join(' | ') && new Set(phoneDots).size === 3,
      'the dots say which cut is which: each tab has the two colours of the two features its cut goes round, and no two tabs the same', `(${phoneDots.join(' | ')})`);
    const closed = t3.cards.filter((c) => !c.open);
    ok(last.open && t3.open === last.id && closed.length === 2 && closed.every((c) => c.rows.length === 0 && !c.join && !c.show) && last.ground !== closed[0].ground && last.rows.length === 2 && last.rows[0].y >= last.tab.b - 0.5
      && !!last.show && !!last.join && last.show.y >= last.tab.y - 0.5 && last.show.b <= last.tab.b + 0.5 && last.join.y >= last.tab.y - 0.5 && last.join.b <= last.tab.b + 0.5 && last.show.x > tabs[2].r && last.join.x > last.show.r && last.join.r <= t3.box.r && last.join.r > t3.box.r - 14,
      'the open cut\'s tab is lit; its two keys, the target and Join, stand at the end of the tabs\' line, and its Length and its Twist under the tabs; the other two cuts are their tabs alone',
      `(the open tab ${last.ground}, the others ${closed.length ? closed[0].ground : '?'}; the target at ${last.show ? R(last.show.x) : '?'}, Join to ${last.join ? R(last.join.r) : '?'} of ${R(t3.box.r)}; the Length from ${last.rows[0] ? R(last.rows[0].y) : '?'}, the tabs to ${R(last.tab.b)})`);
    ok(oneScreen(t3) && same(t3.slot, off.slot) && same(t3.box, t1.box) && t3.status === '' && t3.sub === '' && !NAMED.test(t3.boxSays),
      'cut into pairs of pants, the page is one screen still: the picture where it stood before the scissors, the cuts\' box as large as with one cut, and nothing said', `(the picture ${px(t3.slot)}; the cuts' box ${px(t3.box)}; it reads "${t3.boxSays}")`);
    // a tap on another tab opens that cut, and no tab changes its size
    const first = t3.cards[0].id;
    await P.tap(`#cards .card[data-cut="${first}"] .card-pick`); await P.waitForFunction((o) => window.orbiflow.state().open === o, first, { timeout: 5000 }).catch(() => null); await waitFrames(P, 3);
    const t4 = await look(P), now = t4.cards[0] || {};
    ok(t4.open === first && now.open && now.rows.length === 2 && !!now.join && t4.cards.every((c, i) => same(c.tab, t3.cards[i].tab)) && same(t4.box, t3.box) && same(t4.slot, t3.slot) && t4.cards.slice(1).every((c) => c.rows.length === 0)
      && now.join.r <= t4.box.r && now.join.r > t4.box.r - 14 && now.join.y >= now.tab.y - 0.5 && now.join.b <= now.tab.b + 0.5,
      'a tap on the first tab opens that cut: its sliders and its keys take the place of the other\'s, and no tab has moved or changed its size (the open one was wide, with its names, and the others narrow)',
      `(the tabs ${t4.cards.map((c) => R(c.tab.w)).join(', ')} px wide at ${t4.cards.map((c) => R(c.tab.x)).join(', ')}; Join to ${now.join ? R(now.join.r) : '?'})`);
    adr3 = t4.address;
    // the scissors off and on; the window made wide and narrow again
    await snip(P, false);
    const o2 = await look(P);
    await snip(P, true);
    const o3 = await look(P);
    ok(!o2.toy && !o2.box && same(o2.slot, off.slot) && o3.toy && o3.cards.length === 3 && o3.cards.every((c, i) => Math.abs(c.tab.w - t3.cards[i].tab.w) < 0.6) && same(o3.slot, off.slot) && !/toy/.test(o2.address + o3.address),
      'the scissors let go and pressed again: the page as it was before them, then the three tabs again; the picture does not move for either, and no address says toy', `(the picture ${px(o2.slot)}, then ${px(o3.slot)})`);
    await P.setViewportSize({ width: 1000, height: 800 }); await waitFrames(P, 6); await rest(P);
    const wide = await look(P);
    await P.setViewportSize({ width: 448, height: 875 }); await waitFrames(P, 6); await rest(P);
    const narrow = await look(P);
    // (the full page's cards were one under another until his note of Fri 11 Dec 2026, 18:15: "I have to scroll to select the cuts. I want the tabbed interface like it's done on the phone")
    ok(!wide.toy && !wide.cls && wide.cards.length === 3 && wide.cards.filter((c) => c.rows.length === 2).length === 1 && wide.cards.filter((c) => c.rows.length === 0).length === 2 && new Set(wide.cards.map((c) => Math.round(c.top))).size === 1 && narrow.toy && narrow.cards.filter((c) => c.rows.length === 2).length === 1 && oneScreen(narrow),
      'the window made wide with the scissors on (1000 × 800) has the full page, and the three cuts are three tabs on one line there too, the open one with its two sliders in sight; made a phone\'s again, the one screen and the tabs', `(wide: ${wide.cards.map((c) => c.rows.length).join(', ')} rows; narrow: ${narrow.cards.map((c) => c.rows.length).join(', ')})`);
    await ctx.close();
  }

  // -- the same three cuts on a desk: three tabs of one card there too, each with its number and its dots
  // (cards one under the other until his note of Fri 11 Dec 2026, 18:15: "I have to scroll to select the cuts. I want the tabbed interface like it's done on the phone")
  {
    const { ctx, page: D } = await open({ viewport: { width: 1280, height: 900 } }, adr3 || 'k=222222', true, true, true);
    await rest(D);
    if (!(await state(D)).dec) { await D.click('#dec'); await D.waitForFunction(() => window.orbiflow.state().dec === true); await rest(D); await waitFrames(D, 3); }
    const d = await look(D);
    const tops = d.cards.map((c) => R(c.top));
    ok(!d.toy && !d.cls && d.cards.length === 3 && new Set(tops).size === 1 && d.cards[0].tab.x < d.cards[1].tab.x && d.cards[1].tab.x < d.cards[2].tab.x && d.cards.filter((c) => c.rows.length === 2).length === 1 && d.cards.filter((c) => c.rows.length === 0).length === 2 && d.cards.map((c) => c.says).join() === '1,2,3' && d.cards.every((c) => !c.names)
      && d.cards.map(dotsOf).join(' | ') === phoneDots.join(' | ') && d.cards.every((c, i) => c.title.startsWith(`Cut ${i + 1}: `) && /\|/.test(c.called)) && !/toy/.test(d.address),
      'on a desk (1280 × 900) the same surface is no toy, and its three cuts are three tabs on one line, the open one with its two sliders: each tab is its number and the same dots; the names are what a pointer held over the tab is told',
      `(the heads at ${tops.join(', ')} px; they read ${d.cards.map((c) => '"' + c.says + '"').join(' ')}; "${d.cards.length ? d.cards[0].title.slice(0, 60) : ''}…")`);
    ok(d.status === '' && d.sub === '' && !WORDS.test(d.status + ' ' + d.sub) && !NAMED.test(d.boxSays), 'and there too the page says nothing once every cut is made, and no card names its cut in letters: the page was opened afresh on the address of the three cuts, and the words it comes with ("Tap two features") are gone', `(the line: "${d.sub}"; the page says: "${d.status}")`);
    // (the two lines are cleared when a surface is loaded, not only written over: a page that stood on another
    // surface, which has something to say, and is handed this address says nothing either)
    await D.evaluate(() => { location.hash = '#k=2223'; }); await D.waitForFunction(() => window.orbiflow.state().cuts.length === 0, null, { timeout: 15000 }); await rest(D); await waitFrames(D, 3);
    const mid = await look(D);
    await D.evaluate((a) => { location.hash = '#' + a; }, adr3 || 'k=222222'); await D.waitForFunction(() => window.orbiflow.state().cuts.length === 3, null, { timeout: 15000 }).catch(() => {}); await rest(D); await waitFrames(D, 3);
    const back = await look(D);
    ok(mid.status !== '' && mid.sub !== '' && back.cards.length === 3 && back.status === '' && back.sub === '',
      'a page that stood on another surface (2223, which says what it takes) and is then handed the address of the three cuts says nothing either: the line and the status are cleared at a load, not left over',
      `(2223: "${mid.sub}" and "${mid.status.slice(0, 48)}"; then: "${back.sub}" and "${back.status.slice(0, 48)}", ${back.cards.length} cuts)`);
    await ctx.close();
  }

  // -- a handle: its waist has the handle's two ends, and the cut round the handle the two cone points
  {
    const { ctx, page: P } = await open(phone(448, 875), 'k=o33', true, true);
    await rest(P);
    await snip(P, true);
    const paint = (await look(P)).feats;
    await cutNext(P);
    const g = await look(P), w = g.cards[0] || { dots: [], tab: {} }, c = g.cards[1] || { dots: [], tab: {} };
    const ends = paint.filter((f) => /^o/.test(f.name)).map((f) => f.name), cones = paint.filter((f) => /^[P-Z]/.test(f.name)).map((f) => f.name);
    ok(g.cuts === 2 && ends.length === 2 && cones.length === 2 && dotsOf(w) === colours({ feats: paint }, ends) && /\(handle\)$/.test(w.called) && dotsOf(c) === colours({ feats: paint }, cones) && dotsOf(w) !== dotsOf(c) && Math.abs(w.tab.w - c.tab.w) < 0.6 && !w.names && !c.names,
      'o33: the waist of the handle shows the handle\'s two ends, and the cut round the handle, whose smaller side is those same two ends, shows the two cone points beyond it: no two tabs have the same dots where that can be helped',
      `("${w.called}": ${w.dots.join(' ')}; "${c.called}": ${c.dots.join(' ')})`);
    await ctx.close();
  }

  // -- six cuts: narrower tabs, all of one size, and still one line with the open cut's keys
  {
    const { ctx, page: P } = await open(phone(448, 875), 'k=222222222', true, true);
    await rest(P);
    const off = await look(P);
    await snip(P, true);
    const empty = await look(P);
    for (let i = 0; i < 6; i++) await cutNext(P);
    const g = await look(P), tabs = g.cards.map((c) => c.tab), ws = tabs.map((t) => t.w), last = g.cards[g.cards.length - 1] || {};
    ok(g.cuts === 6 && Math.max(...ws) - Math.min(...ws) < 0.6 && ws[0] >= 47.5 && ws[0] < 64 && new Set(tabs.map((t) => R(t.y))).size === 1 && !!last.join && last.join.y >= last.tab.y - 0.5 && last.join.b <= last.tab.b + 0.5 && last.join.r <= g.box.r
      && same(g.box, empty.box) && oneScreen(g) && same(g.slot, off.slot) && g.cards.every((c) => c.dots.length >= 2 && c.dots.length <= 4 && !c.names),
      'a sphere of nine cone points cut six times: six tabs of one size, narrower than three would be, on the one line with the open cut\'s keys; the cuts\' box is as tall as it was empty, and the picture has not moved',
      `(the tabs ${ws.map((w) => R(w)).join(', ')} px wide; Join to ${last.join ? R(last.join.r) : '?'} of ${g.box ? R(g.box.r) : '?'}; the box ${px(g.box)}; dots ${g.cards.map((c) => c.dots.length).join(', ')})`);
    await ctx.close();
  }
  ok(errors.length === err0, 'no error on the page through all of it', errors.slice(err0, err0 + 4).join(' | '));
}, 16);

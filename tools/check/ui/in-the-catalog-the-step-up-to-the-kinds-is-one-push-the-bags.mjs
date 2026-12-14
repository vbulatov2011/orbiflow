import { section, ok, waitFrames, openBare, rest } from '../harness.mjs';

// -- his note of Mon 7 Dec 2026, 14:29: "When I'm looking at the catalog cards, there's a button to go up. Um, I
// should be able to have an animation where I swipe, swipe, swipe down to return to the top card. And also the left
// and right should be just moving, swiping animations." The step up to the kinds is one push, as a step to the next
// kind is: the bag's board goes down and out while the kinds come in from above, by the key Up, by the keyboard,
// and under a finger that pulls the board down. And three flaws of the push across are gone: both boards popped in
// from nothing while they slid, the copy that leaves jumped by the finger's offset as the finger let go, and a
// scrolled board jumped to its top.
section('his note of Mon 7 Dec 2026, 14:29: in the catalog the step up to the kinds is one push, the bag\'s board going down and out as the kinds come in from above, by the key Up, the keyboard and a pull down; in a push nothing pops, and the board that leaves starts where it stood', async () => {
  const phone = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true };
  const fs = (pg) => pg.evaluate(() => window.orbiflow.famous.state());
  const settled = async (pg) => { await pg.waitForFunction(() => { const s = window.orbiflow.famous.state().slide; return !s.on && !s.ghosts; }, null, { timeout: 4000 }); await waitFrames(pg, 2); };
  // (do `act` in the page and watch the two boards frame by frame until the push is over; places are from the room's top left)
  // (anims: the animations that run on the two, the push's own left out: since his note of 22:16 that day the browser plays the push)
  const watch = (pg, act) => pg.evaluate(async (act) => {
    const f = window.orbiflow.famous, body = document.getElementById('famous-body'), board = document.getElementById('famous-list'), gv = document.getElementById('orbiflow-slide-blur-vg'), gx = document.getElementById('orbiflow-slide-blur-g');
    const o = body.getBoundingClientRect(), was = board.getBoundingClientRect(), cat = f.state().cat;
    const dim = (root) => { const t = [...root.querySelectorAll('.famous-tile, .famous-tray, .famous-bag, .famous-mini, .famous-sign')].map((x) => +getComputedStyle(x).opacity); return t.length ? Math.min(...t) : -1; };
    const sig = (g, i) => parseFloat(((g && g.getAttribute('stdDeviation')) || '0 0').split(' ')[i] || '0');
    if (act === 'up') document.getElementById('famous-back').click();
    else if (act === 'next') document.getElementById('famous-next').click();
    else if (act) document.getElementById('famous').dispatchEvent(new KeyboardEvent('keydown', { key: act, bubbles: true }));
    const out = [];
    for (let k = 0; k < 90; k++) {
      const gh = body.querySelector('.famous-ghost'), s = f.state(), g = gh ? gh.getBoundingClientRect() : null, b = board.getBoundingClientRect();
      out.push({ on: s.slide.on, level: s.level, g: g ? { top: g.top - o.top, left: g.left - o.left } : null, b: { top: b.top - o.top, bottom: b.bottom - o.top, left: b.left - o.left }, up: sig(gv, 1), upX: sig(gv, 0), across: sig(gx, 0), filt: board.style.filter, gfilt: gh ? gh.style.filter : '', dim: Math.min(dim(board), gh ? dim(gh) : 1), anims: [...board.getAnimations({ subtree: true }), ...(gh ? gh.getAnimations({ subtree: true }) : [])].filter((a) => a.id !== 'orbiflow-glide').length, flow: getComputedStyle(body).overflowY, inert: gh ? gh.inert && gh.getAttribute('aria-hidden') === 'true' && !gh.id && !gh.querySelector('[data-id], [id]') : null });
      if (k > 2 && !s.slide.on && !gh) break;
      await new Promise((r) => requestAnimationFrame(r));
    }
    const b = board.getBoundingClientRect(), a = document.activeElement, s = f.state();
    return { room: o.height, was: { top: was.top - o.top, left: was.left - o.left }, cat, out, rest: { top: b.top - o.top, left: b.left - o.left, transform: board.style.transform, filter: board.style.filter, ghosts: body.querySelectorAll('.famous-ghost').length, up: gv ? gv.getAttribute('stdDeviation') : '', rising: body.dataset.rising || '', flow: getComputedStyle(body).overflowY, scroll: body.scrollTop, focus: a && a.dataset ? a.dataset.open || a.id || '' : '', level: s.level, cat: s.cat, n: s.slide.n, ups: s.slide.up, open: s.open } };
  }, act);
  const { ctx: xc, page: P } = await openBare(phone, 'k=333');
  await rest(P);
  const cdp = await xc.newCDPSession(P);
  const cats = await P.evaluate(() => window.orbiflow.famous.tree().cats.filter((c) => c.n).map((c) => c.id));
  const openBag = async (pg, c) => { await pg.evaluate((c) => { const f = window.orbiflow.famous; if (!f.state().open) f.open(); f.go(c); }, c); await pg.waitForTimeout(500); await settled(pg); };

  // ---- the key Up: one push down
  await openBag(P, cats[1]);
  let s0 = await fs(P);
  let w = await watch(P, 'up');
  let mv = w.out.filter((f) => f.g !== null);
  const down = mv.every((f, i) => i === 0 || (f.g.top >= mv[i - 1].g.top - 0.5 && f.b.top >= mv[i - 1].b.top - 0.5));
  ok(mv.length >= 8 && w.out[0].level === 0 && down && Math.abs(mv[0].g.top - w.was.top) <= 1 && mv[mv.length - 1].g.top > w.was.top + 0.5 * w.room && mv[0].b.bottom <= 0.5 && mv.every((f) => Math.abs(f.g.left - w.was.left) < 0.6 && Math.abs(f.b.left - w.rest.left) < 0.6),
    'the key Up in an open bag is one push down: the bag\'s board goes down from its place and out, and the kinds come in from above, where none of them stood in the room at first ("an animation where I swipe ... down to return to the top card"); nothing moves sideways',
    `(${mv.length} frames; the bag's board from ${mv.length ? Math.round(mv[0].g.top - w.was.top) : '?'} to ${mv.length ? Math.round(mv[mv.length - 1].g.top - w.was.top) : '?'} px down, in a room ${Math.round(w.room)} high; the kinds' foot began ${mv.length ? Math.round(mv[0].b.bottom) : '?'} px from the room's top)`);
  const gap = mv.map((f) => f.g.top - f.b.top), travel = mv.length ? w.rest.top - mv[0].b.top : 0;
  ok(mv.length >= 8 && gap.every((d) => Math.abs(d - gap[0]) < 1.5) && travel >= w.room - 0.5, 'the two stay as far apart all the way, a room\'s height and no less: nothing is gone before the other is there, and nothing overlaps', `(${Math.round(Math.min(...gap))} to ${Math.round(Math.max(...gap))} px between their tops; the kinds came ${Math.round(travel)} px, the room is ${Math.round(w.room)})`);
  const peak = Math.max(0, ...mv.map((f) => f.up));
  ok(peak > 2 && peak <= 16.01 && mv.every((f) => f.across === 0 && f.upX === 0) && mv.some((f) => /orbiflow-slide-blur-v/.test(f.filt) && /orbiflow-slide-blur-v/.test(f.gfilt)) && mv[mv.length - 1].up < peak, 'both are blurred up and down by their speed, most where they are fastest, and not across', `(sigma up to ${peak.toFixed(1)} px)`);
  ok(mv.length >= 8 && mv.every((f) => f.dim === 1 && f.anims === 0), 'nothing pops on the way: every bag, key and sign of the two is whole in every frame, and no animation of theirs runs ("just moving, swiping animations")', `(the faintest thing ${Math.min(...mv.map((f) => f.dim)).toFixed(2)} of whole; ${Math.max(...mv.map((f) => f.anims))} animations)`);
  ok(mv.every((f) => f.inert === true) && mv.every((f) => f.flow === 'hidden') && w.rest.flow === 'auto', 'the board that leaves is a copy no press and no reader reaches; the room cannot scroll while the two go, and can again after', `(the room's overflow ${[...new Set(mv.map((f) => f.flow))].join()} on the way, ${w.rest.flow} after)`);
  ok(w.rest.level === 0 && w.rest.open && w.rest.transform === '' && w.rest.filter === '' && w.rest.ghosts === 0 && /^0 0(\.0+)?$/.test(w.rest.up) && w.rest.rising === '' && w.rest.scroll === 0 && w.rest.focus === cats[1] && w.rest.n === s0.slide.n + 1 && w.rest.ups === s0.slide.up + 1,
    'at its end the kinds stand in place, sharp, the copy is gone, and the keyboard is on the sign of the bag it came out of', `(focus on ${w.rest.focus}; "${w.rest.up}")`);
  // ---- the keyboard: the same push
  await openBag(P, cats[2]);
  s0 = await fs(P);
  w = await watch(P, 'Backspace'); mv = w.out.filter((f) => f.g !== null);
  ok(mv.length >= 8 && w.rest.level === 0 && w.rest.ups === s0.slide.up + 1 && w.rest.focus === cats[2] && mv[0].b.bottom <= 0.5 && mv.every((f) => f.dim === 1), 'the keyboard\'s key back makes the same push', `(${mv.length} frames)`);

  // ---- under a finger the bag's board goes down, and the sheet stays
  await openBag(P, cats[1]);
  s0 = await fs(P);
  const geo = await P.evaluate(() => { const b = document.getElementById('famous-body').getBoundingClientRect(), bd = document.getElementById('famous-list').getBoundingClientRect(), sh = document.querySelector('#famous .famous-sheet').getBoundingClientRect(); return { x: b.left + b.width / 2, y: bd.top + 30, top: bd.top, left: bd.left, sheet: sh.top, room: b.height, bodyY: b.top + 0.8 * b.height, w: b.width }; });
  const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: Math.round(x), y: Math.round(y), id: 1 }] });
  const where = () => P.evaluate(() => ({ b: document.getElementById('famous-list').getBoundingClientRect().top, bl: document.getElementById('famous-list').getBoundingClientRect().left, gl: (() => { const gh = document.querySelector('#famous-body .famous-ghost'); return gh ? gh.getBoundingClientRect().left : null; })(), sh: document.querySelector('#famous .famous-sheet').getBoundingClientRect().top, s: window.orbiflow.famous.state() }));
  const pullTo = async (dy, n = 10, ms = 40) => { await touch('touchStart', geo.x, geo.y); for (let i = 1; i <= n; i++) { await touch('touchMove', geo.x + (i % 2), geo.y + (dy * i) / n); await P.waitForTimeout(ms); } await waitFrames(P, 2); return where(); };
  // (the first thing that happens to the copy: where it stands as it appears)
  const firstCopy = () => P.evaluate(() => new Promise((res) => { const body = document.getElementById('famous-body'), board = document.getElementById('famous-list'); const mo = new MutationObserver(() => { const gh = body.querySelector('.famous-ghost'); if (!gh) return; mo.disconnect(); const g = gh.getBoundingClientRect(), b = board.getBoundingClientRect(), o = body.getBoundingClientRect(); res({ top: g.top, left: g.left, level: window.orbiflow.famous.state().level, cat: window.orbiflow.famous.state().cat, bBottom: b.bottom - o.top, bLeft: b.left }); }); mo.observe(body, { childList: true }); setTimeout(() => { mo.disconnect(); res(null); }, 2500); }));
  let d = await pullTo(60);
  ok(Math.abs(d.b - geo.top - 50) < 2 && Math.abs(d.sh - geo.sheet) < 0.6 && d.s.level === 1 && d.s.pull.pulling && d.s.pull.part, 'a finger that pulls the bag\'s board 60 px down takes the board 50 px along (past the 10 px a tap may wander), under the head: the sheet stays where it is', `(the board ${(d.b - geo.top).toFixed(1)} px down, the sheet ${(d.sh - geo.sheet).toFixed(1)})`);
  await P.waitForTimeout(600);                                               // (no flick: held, and short of the way)
  await touch('touchEnd'); await P.waitForTimeout(320); await waitFrames(P, 2);
  d = await where();
  ok(d.s.level === 1 && d.s.cat === cats[1] && Math.abs(d.b - geo.top) < 0.6 && d.s.slide.up === s0.slide.up && !d.s.pull.busy, 'let go there, the board comes back to its place and the bag stays', `(${(d.b - geo.top).toFixed(1)} px off)`);
  d = await pullTo(200);
  await P.waitForTimeout(600);
  let first = firstCopy();
  await touch('touchEnd');
  first = await first;
  await settled(P);
  d = await where();
  ok(first !== null && Math.abs(first.top - (geo.top + 190)) < 3 && first.level === 0 && first.bBottom <= 190.5 && d.s.level === 0 && d.s.open && Math.abs(d.sh - geo.sheet) < 0.6 && d.s.slide.up === s0.slide.up + 1 && d.s.pull.handed >= 1,
    'pulled 200 px down and let go, it goes on up to the kinds, and the push begins where the finger left the board: the copy stands 190 px down as it appears, the kinds come in over it, and the sheet never left its place',
    `(the copy began ${first ? Math.round(first.top - geo.top) : 'nowhere'} px down; the sheet ${(d.sh - geo.sheet).toFixed(1)} px off; level ${d.s.level})`);

  // ---- the push across: the board that leaves goes on from where the finger left it, and nothing pops
  // (since his note of 22:16 that day the board under the finger is its own keys in a frame, with the next kind's
  //  board laid beside it from the first; until then a copy was made as the finger let go)
  await openBag(P, cats[1]);
  await touch('touchStart', geo.x, geo.bodyY);
  for (let i = 1; i <= 10; i++) { await touch('touchMove', geo.x - 15 * i, geo.bodyY + (i % 2)); await P.waitForTimeout(20); }
  await waitFrames(P, 2);
  d = await where();
  await P.waitForTimeout(800);                                               // (no sweep: held; far enough all the same, 150 of 390 px)
  const nA = d.s.slide.n;
  const lifting = P.evaluate((n0) => new Promise((res) => {
    const body = document.getElementById('famous-body'), board = document.getElementById('famous-list'); let k = 0;
    const tick = () => { const gh = body.querySelector('.famous-ghost'), s = window.orbiflow.famous.state(); if (s.slide.n > n0 && gh) { res({ left: gh.getBoundingClientRect().left, bLeft: board.getBoundingClientRect().left, cat: s.cat }); return; } if (++k > 150) { res(null); return; } requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
  }), nA);
  await touch('touchEnd');
  first = await lifting;
  await settled(P);
  ok(d.gl !== null && Math.abs(d.gl - geo.left + 150) < 2 && Math.abs(d.bl - d.gl - geo.w) < 1.5 && first !== null && first.left <= geo.left - 150 + 0.5 && first.left > geo.left - 150 - 0.35 * geo.w && first.cat === cats[2] && Math.abs(first.bLeft - first.left - geo.w) < 1.5,
    'a finger that takes the board 150 px across and lets go: the board that leaves goes on from there, 150 px across, with the next kind a board\'s width beside it (until this day a copy began 300 px across: the finger\'s offset twice)',
    `(the board under the finger ${d.gl === null ? '?' : (d.gl - geo.left).toFixed(0)} px; the first frame of the push has it at ${first ? Math.round(first.left - geo.left) : 'nowhere'} px, the next kind at ${first ? Math.round(first.bLeft - geo.left) : '?'})`);
  w = await watch(P, 'next'); mv = w.out.filter((f) => f.g !== null);
  ok(mv.length >= 8 && mv.every((f) => f.dim === 1 && f.anims === 0) && mv.every((f) => f.up === 0), 'in a push across nothing pops either: the keys and trays of both boards are whole in every frame (they were gone at its first frame, and came back one by one: "right now things just disappear and reappear")', `(${mv.length} frames; the faintest thing ${mv.length ? Math.min(...mv.map((f) => f.dim)).toFixed(2) : '?'} of whole; ${mv.length ? Math.max(...mv.map((f) => f.anims)) : '?'} animations)`);
  // a board that is opened still pops: the book shown again, the kinds gone to, a bag gone into (each after a push,
  // whose mark on the board would keep it from popping)
  const pops = () => P.evaluate(() => document.getElementById('famous-list').getAnimations({ subtree: true }).length);
  const marked = () => P.evaluate(() => document.getElementById('famous-list').dataset.from || '');
  const m1 = await marked();
  await P.evaluate(() => window.orbiflow.famous.close()); await P.waitForTimeout(300);
  await P.evaluate(() => window.orbiflow.famous.open()); await waitFrames(P, 2);
  const popsS = await pops();
  await P.waitForTimeout(700);
  await P.evaluate(() => document.getElementById('famous-next').click()); await settled(P);
  const m2 = await marked();
  await P.evaluate(() => window.orbiflow.famous.go(null)); await waitFrames(P, 2);
  const popsK = await pops();
  await P.waitForTimeout(700);
  await P.evaluate((c) => document.querySelector(`.famous-sign[data-open="${c}"]`).click(), cats[1]);
  await waitFrames(P, 2);
  const popsB = await pops();
  await P.waitForTimeout(700);
  ok(m1 !== '' && m2 !== '' && popsS >= 4 && popsK >= 4 && popsB >= 4, 'a board that is opened pops as it did, also after a push: the book shown again, the kinds when the catalog goes to them, a bag when its sign is pressed', `(${popsS}, ${popsK} and ${popsB} animations; the boards before them had come from "${m1}" and "${m2}")`);

  // ---- a board that was scrolled leaves from where it stood
  await P.setViewportSize({ width: 390, height: 460 });
  await waitFrames(P, 3);
  const fat = await P.evaluate(() => { const cs = window.orbiflow.famous.tree().cats.filter((c) => c.n); let fat = cs[1]; for (const c of cs.slice(0, cs.length - 1)) if (c.n > fat.n) fat = c; return fat.id; });
  await openBag(P, fat);
  const more = await P.evaluate(() => { const b = document.getElementById('famous-body'); return b.scrollHeight - b.clientHeight; });
  if (more > 60) {
    await P.evaluate(() => { document.getElementById('famous-body').scrollTop = 50; }); await waitFrames(P, 2);
    w = await watch(P, 'up'); mv = w.out.filter((f) => f.g !== null);
    const travelS = mv.length ? w.rest.top - mv[0].b.top : 0;
    ok(mv.length >= 8 && w.was.top < 0 && Math.abs(mv[0].g.top - w.was.top) <= 1 && travelS >= w.room - w.was.top - 1 && mv[0].b.bottom <= 0.5 && w.rest.level === 0 && w.rest.scroll === 0 && mv[mv.length - 1].g.top > 0.4 * w.room,
      'a bag\'s board that was scrolled 50 px, and the key Up: the copy begins where the board stood, scrolled as it was, and the two go that much further than a room, so all of it is out at the end',
      `(the board stood ${Math.round(w.was.top)} px from the room's top, the copy began at ${mv.length ? Math.round(mv[0].g.top) : '?'}; they went ${Math.round(travelS)} px in a room of ${Math.round(w.room)})`);
    await openBag(P, fat);
    await P.evaluate(() => { document.getElementById('famous-body').scrollTop = 50; }); await waitFrames(P, 2);
    w = await watch(P, 'next'); mv = w.out.filter((f) => f.g !== null);
    ok(mv.length >= 8 && w.was.top < 0 && mv.every((f) => Math.abs(f.g.top - w.was.top) <= 1), 'the same board stepped across: its copy stays at the height it stood at all the way out (it jumped 50 px down, to its own top, as the push began)', `(the board stood at ${Math.round(w.was.top)} px; the copy from ${mv.length ? Math.round(mv[0].g.top) : '?'} to ${mv.length ? Math.round(mv[mv.length - 1].g.top) : '?'})`);
  } else { ok(false, 'a bag\'s board that was scrolled: the fullest bag has more than a screen of 460 px shows', `(${fat}: ${more})`); }
  await xc.close();

  // ---- less motion asked for: the kinds are there at once
  {
    const { ctx, page: Q } = await openBare({ ...phone, reducedMotion: 'reduce' }, 'k=333');
    await rest(Q);
    const qc = await ctx.newCDPSession(Q);
    await Q.evaluate((c) => { const f = window.orbiflow.famous; f.open(); f.go(c); }, cats[1]); await Q.waitForTimeout(300);
    const q0 = await fs(Q);
    const now = await Q.evaluate(() => { document.getElementById('famous-back').click(); const f = window.orbiflow.famous.state(), board = document.getElementById('famous-list'); return { level: f.level, ghosts: f.slide.ghosts, on: f.slide.on, n: f.slide.n, transform: board.style.transform }; });
    await Q.evaluate((c) => window.orbiflow.famous.go(c), cats[1]); await Q.waitForTimeout(300);
    const g2 = await Q.evaluate(() => { const bd = document.getElementById('famous-list').getBoundingClientRect(), b = document.getElementById('famous-body').getBoundingClientRect(); return { x: b.left + b.width / 2, y: bd.top + 30, top: bd.top }; });
    const t2 = (type, x, y) => qc.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: Math.round(x), y: Math.round(y), id: 1 }] });
    await t2('touchStart', g2.x, g2.y); for (let i = 1; i <= 10; i++) { await t2('touchMove', g2.x + (i % 2), g2.y + 20 * i); await Q.waitForTimeout(30); }
    await waitFrames(Q, 2);
    const held = await Q.evaluate(() => document.getElementById('famous-list').getBoundingClientRect().top);
    await Q.waitForTimeout(500);
    await t2('touchEnd'); await waitFrames(Q, 2);
    const after = await Q.evaluate(() => { const f = window.orbiflow.famous.state(), board = document.getElementById('famous-list'); return { level: f.level, open: f.open, ghosts: f.slide.ghosts, on: f.slide.on, n: f.slide.n, transform: board.style.transform, transition: board.style.transition }; });
    ok(now.level === 0 && now.ghosts === 0 && !now.on && now.n === q0.slide.n && now.transform === '' && Math.abs(held - g2.top - 190) < 2 && after.level === 0 && after.open && after.ghosts === 0 && !after.on && after.transform === '' && after.transition === '',
      'where less motion is asked for there is no push: the key Up shows the kinds at once, and a board that a finger pulled down and let go is the kinds\' at once, in its place',
      `(after the key: level ${now.level}, ${now.ghosts} copies; the finger had the board ${(held - g2.top).toFixed(0)} px down; after it: level ${after.level}, "${after.transform}")`);
    await ctx.close();
  }
  // ---- a desk and a mouse: the key Up makes the same push
  {
    const { ctx, page: D } = await openBare({ viewport: { width: 1280, height: 860 } }, 'k=333');
    await rest(D);
    await openBag(D, cats[1]);
    w = await watch(D, 'up'); mv = w.out.filter((f) => f.g !== null);
    ok(mv.length >= 8 && w.rest.level === 0 && w.rest.transform === '' && w.rest.ghosts === 0 && mv[0].b.bottom <= 0.5 && mv.every((f) => f.dim === 1 && f.anims === 0 && f.flow === 'hidden') && w.rest.flow === 'auto', 'on a desk, by a mouse, the key Up makes the same push', `(${mv.length} frames, in a room ${Math.round(w.room)} px high)`);
    await ctx.close();
  }
}, 9);

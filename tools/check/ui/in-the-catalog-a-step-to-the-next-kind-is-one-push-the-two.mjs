import { section, ok, waitFrames, openBare, rest } from '../harness.mjs';

section('his notes of Sun 6 Dec 2026, 16:19, and Mon 7 Dec, 14:29: in the catalog a step to the next kind is one push, the two boards sliding together, blurred by their speed; a board follows the finger', async () => {
  const phone = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true };
  const fs = (pg) => pg.evaluate(() => window.orbiflow.famous.state());
  const settled = async (pg) => { await pg.waitForFunction(() => { const s = window.orbiflow.famous.state().slide; return !s.on && !s.ghosts; }, null, { timeout: 4000 }); await waitFrames(pg, 2); };
  // (do `act` in the page and watch the boards frame by frame until the push is over)
  const watch = (pg, act) => pg.evaluate(async (act) => {
    const body = document.getElementById('famous-body'), board = document.getElementById('famous-list'), g = document.getElementById('orbiflow-slide-blur-g');
    const out = []; const W = body.clientWidth;
    if (act === 'next') document.getElementById('famous-next').click(); else if (act === 'prev') document.getElementById('famous-prev').click();
    else if (act) document.getElementById('famous').dispatchEvent(new KeyboardEvent('keydown', { key: act, bubbles: true }));
    for (let k = 0; k < 90; k++) {
      const gh = body.querySelector('.famous-ghost'), s = window.orbiflow.famous.state();
      out.push({ on: s.slide.on, cat: s.cat, b: board.getBoundingClientRect().left, g: gh ? gh.getBoundingClientRect().left : null, sigma: parseFloat((g.getAttribute('stdDeviation') || '0').split(' ')[0]), up: parseFloat((g.getAttribute('stdDeviation') || '0 0').split(' ')[1] || '0'), filt: board.style.filter, gfilt: gh ? gh.style.filter : '', inert: gh ? gh.inert && gh.getAttribute('aria-hidden') === 'true' && !gh.id && !gh.querySelector('[data-id], [id]') && gh.querySelectorAll('.famous-tile').length > 0 : null });
      if (k > 2 && !s.slide.on && !gh) break;
      await new Promise((r) => requestAnimationFrame(r));
    }
    return { W, out, rest: { b: board.getBoundingClientRect().left, transform: board.style.transform, filter: board.style.filter, ghosts: body.querySelectorAll('.famous-ghost').length, sigma: g.getAttribute('stdDeviation') } };
  }, act);
  const { ctx: xc, page: P } = await openBare(phone, 'k=333');
  await rest(P);
  const cdp = await xc.newCDPSession(P);
  const cats = await P.evaluate(() => window.orbiflow.famous.tree().cats.filter((c) => c.n).map((c) => c.id));
  await P.evaluate((c) => { window.orbiflow.famous.open(); window.orbiflow.famous.go(c); }, cats[1]); await P.waitForTimeout(500); await settled(P);
  const home = await P.evaluate(() => document.getElementById('famous-list').getBoundingClientRect().left);
  let s0 = await fs(P);
  // -- the arrow: one push
  let w = await watch(P, 'next');
  let mv = w.out.filter((f) => f.g !== null);
  const apart = mv.map((f) => f.b - f.g), mono = mv.every((f, i) => i === 0 || (f.g <= mv[i - 1].g + 0.5 && f.b <= mv[i - 1].b + 0.5));
  ok(mv.length >= 8 && w.out[w.out.length - 1].cat === cats[2] && mono && mv[0].g <= home + 1 && mv[mv.length - 1].g < home - 0.6 * w.W && mv[0].b > home + 0.3 * w.W, 'the arrow to the next kind is one push to the left: the board that was there slides out as the next slides in from the right ("a sliding motion ... right now things just disappear and reappear")', `(${mv.length} frames; the old board from ${Math.round(mv[0].g - home)} to ${Math.round(mv[mv.length - 1].g - home)} px, the new from ${Math.round(mv[0].b - home)})`);
  ok(apart.every((d) => Math.abs(d - w.W) < 1.5), 'the two stay a board\'s width apart all the way: nothing is gone and nothing overlaps', `(${Math.round(Math.min(...apart))} to ${Math.round(Math.max(...apart))} px, the board ${w.W})`);
  const peak = Math.max(...mv.map((f) => f.sigma));
  ok(peak > 2 && peak <= 16.01 && mv.every((f) => f.up === 0) && mv.some((f) => /orbiflow-slide-blur/.test(f.filt) && /orbiflow-slide-blur/.test(f.gfilt)) && mv[mv.length - 1].sigma < peak, 'both are blurred along the way by their speed, most where they are fastest, and not up and down ("with proper motion blur")', `(sigma up to ${peak.toFixed(1)} px)`);
  ok(mv.every((f) => f.inert === true), 'the board that leaves is a copy no press and no reader reaches: inert, hidden from a reader, with no id and no key\'s id in it');
  ok(Math.abs(w.rest.b - home) < 0.6 && w.rest.transform === '' && w.rest.filter === '' && w.rest.ghosts === 0 && /^0(\.0+)? 0$/.test(w.rest.sigma), 'at its end the next kind\'s board stands in place, sharp, and the copy is gone', `(${(w.rest.b - home).toFixed(1)} px off; "${w.rest.sigma}")`);
  // -- the arrow back, and the keys: the same push, from the other side
  w = await watch(P, 'prev'); mv = w.out.filter((f) => f.g !== null);
  ok(mv.length >= 8 && w.out[w.out.length - 1].cat === cats[1] && mv[mv.length - 1].g > home + 0.6 * w.W && mv[0].b < home - 0.3 * w.W && mv.every((f) => Math.abs(f.g - f.b - w.W) < 1.5), 'the arrow to the kind before pushes the other way: the next comes from the left');
  await settled(P);
  const n0 = (await fs(P)).slide.n;
  w = await watch(P, 'ArrowRight'); mv = w.out.filter((f) => f.g !== null);
  ok(mv.length >= 8 && w.out[w.out.length - 1].cat === cats[2] && (await fs(P)).slide.n === n0 + 1, 'the keyboard\'s arrow makes the same push');
  await settled(P);
  // -- a second step while the first still slides: it ends in place, and the new push starts clean
  await P.evaluate(() => { document.getElementById('famous-next').click(); });
  await waitFrames(P, 3);
  await P.evaluate(() => { document.getElementById('famous-next').click(); });
  await waitFrames(P, 2);
  const two = await P.evaluate(() => document.getElementById('famous-body').querySelectorAll('.famous-ghost').length);
  await settled(P);
  let s1 = await fs(P);
  ok(two <= 1 && s1.cat === cats[4] && s1.slide.ghosts === 0 && Math.abs((await P.evaluate(() => document.getElementById('famous-list').getBoundingClientRect().left)) - home) < 0.6, 'a second press while the first push still goes: one copy at most, and it ends two kinds on, in place', `(${two} copies mid-way; at ${s1.cat})`);
  // -- under a finger the board goes along, with the next kind's board beside it (since his note of Mon 7 Dec 2026,
  //    22:16, whose own section has the rest: until then the board went alone, and the next was laid as the finger let go)
  const box = await P.evaluate(() => { const r = document.getElementById('famous-body').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height * 0.8, w: r.width }; });
  const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: Math.round(x), y: Math.round(y), id: 1 }] });
  // (b: where the board #famous-list stands; g: the board that goes along under the finger, in its frame, where the next kind's is laid beside it)
  const under = () => P.evaluate(() => { const gh = document.getElementById('famous-body').querySelector('.famous-ghost'); return { b: document.getElementById('famous-list').getBoundingClientRect().left, g: gh ? gh.getBoundingClientRect().left : null, s: window.orbiflow.famous.state() }; });
  const dragTo = async (dx, n = 8, ms = 20) => { await touch('touchStart', box.x, box.y); for (let i = 1; i <= n; i++) { await touch('touchMove', box.x + (dx * i) / n, box.y + i % 2); await P.waitForTimeout(ms); } await waitFrames(P, 2); return under(); };
  let d = await dragTo(-70);
  ok(d.g !== null && Math.abs(d.g - home + 70) < 2 && Math.abs(d.b - d.g - box.w) < 1.5 && d.s.slide.drag === -70 && d.s.cat === cats[4] && d.s.slide.beside === cats[5], 'a finger that goes 70 px across takes the board 70 px along, the next kind\'s board a board\'s width beside it; the kind that is open is as it was', `(${d.g === null ? 'no board under the finger' : (d.g - home).toFixed(1) + ' px'}; beside it ${d.s.slide.beside})`);
  await P.waitForTimeout(800);                                             // (no sweep: held too long, and not far enough)
  await touch('touchEnd'); await P.waitForTimeout(60); await settled(P);
  s1 = await fs(P);
  ok(s1.cat === cats[4] && Math.abs((await P.evaluate(() => document.getElementById('famous-list').getBoundingClientRect().left)) - home) < 0.6 && s1.slide.drag === 0 && s1.slide.beside === null, 'let go slowly, short of a third of the board, it goes back to its place and the kind stays');
  d = await dragTo(-Math.round(0.4 * box.w), 10, 20);
  await P.waitForTimeout(800);
  const nB = d.s.slide.n, heldAt = d.g === null ? NaN : d.g - home;
  // (the frames from the lift on: where the board that leaves stands in each, and the next kind's)
  const watching = P.evaluate(([n0, home]) => new Promise((res) => {
    const body = document.getElementById('famous-body'), board = document.getElementById('famous-list'), out = []; let k = 0;
    const tick = () => { const gh = body.querySelector('.famous-ghost'), s = window.orbiflow.famous.state(); out.push({ n: s.slide.n, g: gh ? gh.getBoundingClientRect().left - home : null, b: board.getBoundingClientRect().left - home }); if ((s.slide.n > n0 && !s.slide.on && !gh) || ++k > 240) { res(out); return; } requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
  }), [nB, home]);
  await touch('touchEnd');
  const lifted = (await watching).filter((f) => f.n > nB && f.g !== null);
  await settled(P); s1 = await fs(P);
  ok(s1.cat === cats[5] && s1.slide.n === nB + 1 && Math.abs(heldAt + Math.round(0.4 * box.w)) < 2 && lifted.length >= 6 && lifted[0].g <= heldAt + 0.5 && lifted[0].g > heldAt - 0.35 * box.w && lifted.every((f, i) => i === 0 || f.g <= lifted[i - 1].g + 0.5) && lifted.every((f) => Math.abs(f.b - f.g - box.w) < 1.5),
    'let go slowly past a third of the board, it goes on to the next kind, and the push goes on from where the finger left the board: no frame shows it back of that, and the two stay a board\'s width apart',
    `(the finger left it at ${Math.round(heldAt)} px; the first frame of the push has it at ${lifted.length ? Math.round(lifted[0].g) : 'nowhere'}; ${lifted.length} frames)`);
  // -- a quick sweep, as before
  await touch('touchStart', box.x, box.y); for (let i = 1; i <= 4; i++) { await touch('touchMove', box.x + 25 * i, box.y); await P.waitForTimeout(12); } await touch('touchEnd');
  await P.waitForTimeout(60); await settled(P); s1 = await fs(P);
  ok(s1.cat === cats[4], 'a quick sweep of 100 px to the right goes to the kind before, as it did');
  // -- at the last kind there is no next: the board gives a little, and comes back
  await P.evaluate((c) => window.orbiflow.famous.go(c), cats[cats.length - 1]); await P.waitForTimeout(400); await settled(P);
  const homeL = await P.evaluate(() => document.getElementById('famous-list').getBoundingClientRect().left);
  d = await dragTo(-100);
  ok(d.s.after === null && Math.abs(d.b - homeL + 30) < 2, 'at the last kind a finger that goes 100 px toward a next that is not there takes the board 30 px', `(${(d.b - homeL).toFixed(1)} px)`);
  await touch('touchEnd'); await P.waitForTimeout(60); await settled(P); s1 = await fs(P);
  ok(s1.cat === cats[cats.length - 1] && Math.abs((await P.evaluate(() => document.getElementById('famous-list').getBoundingClientRect().left)) - homeL) < 0.6, 'and it comes back to its place');
  // -- a pull down is still a pull, and takes no board sideways
  await xc.close();
  { // (where less motion is asked for: no push)
    const { ctx: rc, page: Q } = await openBare({ ...phone, reducedMotion: 'reduce' }, 'k=333');
    await rest(Q);
    await Q.evaluate((c) => { window.orbiflow.famous.open(); window.orbiflow.famous.go(c); }, cats[1]); await Q.waitForTimeout(300);
    const w2 = await watch(Q, 'next');
    ok(w2.out.every((f) => f.g === null && !f.on) && w2.out[w2.out.length - 1].cat === cats[2] && w2.rest.transform === '', 'where less motion is asked for the next kind is there at once: no copy, no push');
    await rc.close();
  }
}, 8);

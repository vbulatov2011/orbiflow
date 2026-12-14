import path from 'node:path';
import { here, section, ok, waitFrames, openBare, rest } from '../harness.mjs';

// ---- the catalog's boards glide (his note of Mon 7 Dec 2026, 22:16)
// Until then the page moved a push itself, frame by frame, on a curve that set off at its top speed (slideEase), and
// redrew the blur in every frame; under a finger the board went alone, and the next kind's was laid as the finger
// let go: the two then stood for two frames and more, and set off at that top speed whatever the finger's pace.
const SLIDE_M = await import(path.join(here, '..', 'src', 'slide.js'));
section('his note of Mon 7 Dec 2026, 22:16: in the catalog the boards glide: a push is one spring from rest into its place, played by the browser; under a finger the next kind stands beside the board from the first, and a board that is let go goes on at the finger\'s pace', async () => {
  const { GLIDE, glidePlan, glideTop } = SLIDE_M;
  const pad = { viewport: { width: 1194, height: 834 }, deviceScaleFactor: 2, hasTouch: true };
  const phone = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true };
  const fs = (pg) => pg.evaluate(() => window.orbiflow.famous.state());
  const settled = async (pg) => { await pg.waitForFunction(() => { const s = window.orbiflow.famous.state().slide; return !s.on && !s.ghosts && !s.beside; }, null, { timeout: 5000 }); await waitFrames(pg, 2); };
  const openBag = async (pg, c) => { await pg.evaluate((c) => { const f = window.orbiflow.famous; if (!f.state().open) f.open(); f.go(c); }, c); await pg.waitForTimeout(400); await settled(pg); };
  // (how much of its way the spring has left at the time t of it: the places the browser was handed, straight between them)
  const leftAt = (plan, t) => { const u = Math.max(0, Math.min(plan.left.length - 1, t / GLIDE.grid)), i = Math.max(0, Math.min(plan.left.length - 2, Math.floor(u))); return plan.left[i] + (plan.left[i + 1] - plan.left[i]) * (u - i); };
  // (press `act` in the page and watch the two boards frame by frame: their places from the board's own, the time of
  //  the browser's animation, the blur. hold: ms the page's thread is kept busy in the frame the blur first comes on)
  const watch = (pg, act, hold = 0) => pg.evaluate(async ([act, hold]) => {
    const f = window.orbiflow.famous, dlg = document.getElementById('famous'), body = document.getElementById('famous-body'), board = document.getElementById('famous-list'), g = document.getElementById('orbiflow-slide-blur-g');
    const W = body.clientWidth, home = board.getBoundingClientRect().left, out = [];
    const mine = (el) => (el ? el.getAnimations().filter((a) => a.id === 'orbiflow-glide') : []);
    dlg.dispatchEvent(new KeyboardEvent('keydown', { key: act, bubbles: true }));
    for (let k = 0; k < 150; k++) {
      const gh = body.querySelector('.famous-ghost'), s = f.state(), a = mine(board), ag = mine(gh), e = a.length && k < 3 ? a[0].effect : null;
      out.push({ on: s.slide.on, b: board.getBoundingClientRect().left - home, g: gh ? gh.getBoundingClientRect().left - home : null, t: a.length ? a[0].currentTime : null, tg: ag.length ? ag[0].currentTime : null, n: a.length, ng: ag.length,
        sigma: parseFloat((g.getAttribute('stdDeviation') || '0').split(' ')[0]), filt: board.style.filter, gfilt: gh ? gh.style.filter : '',
        how: e ? { easing: e.getTiming().easing, fill: e.getTiming().fill, ms: e.getTiming().duration, places: e.getKeyframes().length, each: [...new Set(e.getKeyframes().map((q) => q.easing))].join() } : null });
      if (k > 2 && !s.slide.on && !gh) break;
      await new Promise((r) => requestAnimationFrame(r));
      if (hold && k === 0) { const t0 = performance.now(); while (performance.now() - t0 < hold) { /* the page's thread is busy */ } }
    }
    const s = f.state();
    return { W, out, v: s.slide.v, ms: s.slide.ms, thrift: s.slide.thrift, dear: s.slide.dear, cat: s.cat, rest: { b: board.getBoundingClientRect().left - home, transform: board.style.transform, filter: board.style.filter, ghosts: body.querySelectorAll('.famous-ghost').length, sigma: g.getAttribute('stdDeviation'), anims: dlg.getAnimations({ subtree: true }).filter((a) => a.id === 'orbiflow-glide').length } };
  }, [act, hold]);
  // (the blur through a push: the strengths it was drawn at, and how many times it was redrawn, its going off counted)
  const blurOf = (w) => { const seq = w.out.map((q) => q.sigma); return { seen: [...new Set(seq.filter((x) => x > 0))].sort((a, b) => a - b), turns: seq.filter((x, i) => x !== (i ? seq[i - 1] : 0)).length + (seq[seq.length - 1] ? 1 : 0) }; };
  // (a finger made in the page: one move a frame, told to the key it came down on, as a browser tells a touch to the
  //  thing it began on; so its pace is known. moves: [dx, dy] a frame; lie: ms it lies still before it lets go; end:
  //  'lift' or 'cancel'. Told back: the two boards as each move is made, as the finger lets go, and in every frame
  //  after, from the room's left and top)
  const finger = (pg, moves, { lie = 0, end = 'lift', from = 0.5 } = {}) => pg.evaluate(async ([moves, lie, end, from]) => {
    const f = window.orbiflow.famous, body = document.getElementById('famous-body'), board = document.getElementById('famous-list'), o = body.getBoundingClientRect();
    const keys = [...board.querySelectorAll('.famous-tile')], key = keys[Math.min(keys.length - 1, Math.floor(from * keys.length))];
    const kr = key.getBoundingClientRect(); let x = kr.left + kr.width / 2, y = kr.top + kr.height / 2;
    const frame = () => new Promise((r) => requestAnimationFrame(r));
    const fire = (type, gone) => { const t = new Touch({ identifier: 7, target: key, clientX: x, clientY: y }); return !key.dispatchEvent(new TouchEvent(type, { bubbles: true, cancelable: true, touches: gone ? [] : [t], targetTouches: gone ? [] : [t], changedTouches: [t] })); };
    const out = [];
    const snap = (what, prevented = false) => {
      const gh = body.querySelector('.famous-ghost'), s = f.state(), g = gh ? gh.getBoundingClientRect() : null, b = board.getBoundingClientRect(), a = board.getAnimations().find((q) => q.id === 'orbiflow-glide');
      out.push({ what, x, y, now: performance.now(), prevented, sigma: parseFloat((document.getElementById('orbiflow-slide-blur-g').getAttribute('stdDeviation') || '0').split(' ')[0]), n: s.slide.n, up: s.slide.up, on: s.slide.on, cat: s.cat, level: s.level, beside: s.slide.beside, v: s.slide.v, t: a ? a.currentTime : null,
        g: g ? { left: g.left - o.left, top: g.top - o.top } : null, b: { left: b.left - o.left, top: b.top - o.top }, here: document.contains(key), framed: !!key.closest('.famous-ghost'), boarded: !!key.closest('#famous-list'), inert: gh ? !!gh.inert : null, head: document.getElementById('famous-next').getAttribute('aria-label') || '' });
    };
    snap('rest');
    fire('touchstart', false); await frame();
    for (const [dx, dy] of moves) { x += dx; y += dy; snap('move', fire('touchmove', false)); await frame(); }
    if (lie > 0) await new Promise((r) => setTimeout(r, lie));
    fire(end === 'cancel' ? 'touchcancel' : 'touchend', true); snap('let go');
    for (let k = 0; k < 150; k++) { await frame(); snap('after'); const q = out[out.length - 1]; if (!q.on && q.g === null && !q.beside) break; }
    return out;
  }, [moves, lie, end, from]);
  const times = (n, move) => Array.from({ length: n }, () => move);
  // (what a finger's record says: its pace over its last tenth of a second, px a second; where it left the board)
  const read = (r) => {
    const moves = r.filter((x) => x.what === 'move'), last = moves[moves.length - 1], go = r.find((x) => x.what === 'let go') || null, after = r.filter((x) => x.what === 'let go' || x.what === 'after'), end = r[r.length - 1];
    const win = moves.filter((x) => last.now - x.now <= 100), dt = win.length > 1 ? last.now - win[0].now : 0;
    const i = cats.indexOf(r[0].cat);
    return { was: r[0].cat, next: cats[i + 1] || null, prev: i > 0 ? cats[i - 1] : null, home: r[0].b.left, moves, last, go, after, end, pace: dt > 0 ? ((last.x - win[0].x) / dt) * 1000 : 0, paceY: dt > 0 ? ((last.y - win[0].y) / dt) * 1000 : 0, held: (last.g ? last.g?.left : last.b.left) - r[0].b.left };
  };
  // (a board let go toward the next kind, and one that goes back: how far the two are from where the spring that
  //  begins at the pace told has them, at the most, px)
  const offGo = (q, W) => { const D = W + q.held, plan = glidePlan(D, q.go.v), fr = q.after.filter((x) => x.g !== null && x.t !== null); return fr.length ? Math.max(...fr.map((x) => Math.max(Math.abs(x.g?.left - q.home - (D * leftAt(plan, x.t) - W)), Math.abs(x.b.left - x.g?.left - W)))) : NaN; };
  const offBack = (q, W) => { const plan = glidePlan(Math.abs(q.held), q.go.v), fr = q.after.filter((x) => x.g !== null && x.t !== null); return fr.length ? Math.max(...fr.map((x) => Math.max(Math.abs(x.g?.left - q.home - q.held * leftAt(plan, x.t)), Math.abs(x.b.left - x.g?.left - W)))) : NaN; };
  const px = (v, d = 2) => (Number.isFinite(v) ? v.toFixed(d) : '?');

  // ---- a key's push, on a screen as wide as an iPad's
  const { ctx: xa, page: A } = await openBare(pad, 'k=333');
  await rest(A);
  const kinds = await A.evaluate(() => { const t = window.orbiflow.famous.tree(); return { cats: t.cats.filter((c) => c.n).map((c) => c.id), of: Object.fromEntries(t.entries.map((e) => [e.id, e.cat])) }; });
  const cats = kinds.cats, kindOf = (id) => kinds.of[id] || '';
  await openBag(A, cats[1]);
  await A.evaluate(() => window.orbiflow.famous.thrift(false));
  let w = await watch(A, 'ArrowRight');
  let mv = w.out.filter((q) => q.g !== null && q.t !== null);
  const WA = w.W, plan = glidePlan(WA, 0);
  const off = mv.length ? Math.max(...mv.map((q) => Math.max(Math.abs(q.b - WA * leftAt(plan, q.t)), Math.abs(q.g - WA * (leftAt(plan, q.t) - 1))))) : NaN;
  ok(mv.length >= 8 && w.cat === cats[2] && off < 1 && mv[0].t === 0 && Math.abs(mv[0].b - WA) < 0.6 && w.v === 0 && Math.abs(w.ms - plan.ms) < 0.01 && plan.ms >= 300 && plan.ms <= 380 && Math.abs(w.rest.b) < 0.6 && w.rest.transform === '' && w.rest.ghosts === 0,
    'a key\'s push is one spring, from rest into its place: in every frame the two boards stand where the spring has them at that time of the way, a board\'s width apart, and the first frame has them at rest ("It should be made more smooth")',
    `(${mv.length} frames, ${px(off)} px off the spring at the most; the way is ${Math.round(plan.ms)} ms long on a board ${WA} px wide)`);
  const how = w.out.map((q) => q.how).find((x) => x) || null;
  ok(how && how.easing === 'linear' && how.each === 'linear' && how.fill === 'both' && how.places === plan.left.length && Math.abs(how.ms - plan.ms) < 0.01 && mv.every((q) => q.n === 1 && q.ng === 1 && q.tg === q.t) && w.rest.anims === 0,
    'the browser plays it: one animation on each board, of the spring\'s places 8.33 ms apart with straight lines between, the two at one time, so the push keeps its pace while the page\'s own thread is busy; none of them is left when it is over',
    `(${how ? how.places : '?'} places in ${how ? Math.round(how.ms) : '?'} ms; "${how ? how.easing : '?'}", fill "${how ? how.fill : '?'}")`);
  let bl = blurOf(w);
  ok(bl.seen.length >= 1 && bl.seen.every((x) => GLIDE.steps.includes(x)) && bl.seen[bl.seen.length - 1] >= 5 && bl.turns >= 2 && bl.turns <= 5 && mv.some((q) => q.sigma > 0 && /orbiflow-slide-blur/.test(q.filt) && /orbiflow-slide-blur/.test(q.gfilt)) && /^0(\.0+)? 0$/.test(w.rest.sigma) && w.rest.filter === '',
    'the blur of their speed is drawn at a few strengths (2.5, 5 and 10 px) and redrawn a handful of times in a push, where it was redrawn in every frame; it is off at the end ("maybe with motion blur")',
    `(at ${bl.seen.join(', ')} px; redrawn ${bl.turns} times in ${w.out.length} frames)`);
  await settled(A);
  await A.evaluate(() => window.orbiflow.famous.thrift(true));
  w = await watch(A, 'ArrowLeft'); bl = blurOf(w);
  const one = Math.max(GLIDE.steps[0], glideTop(plan, WA) / 2);
  ok(w.thrift === true && w.cat === cats[1] && bl.seen.length === 1 && bl.seen[0] === one && bl.turns === 2, 'where a browser is slow at redrawing the blur, it is drawn at one strength in a push: put on once, while the boards are fast, and taken off once', `(at ${bl.seen.join(', ')} px, where ${one} is the one; redrawn ${bl.turns} times)`);
  await settled(A);
  await A.evaluate(() => window.orbiflow.famous.thrift(null));
  // ---- a finger's flick there: the push goes on at the finger's pace
  let r = await finger(A, times(10, [-25, 0])), q = read(r);
  ok(q.go && q.go.n === r[0].n + 1 && q.go.cat === cats[2] && q.go.v > 0.6 * Math.abs(q.pace) && q.go.v < 1.6 * Math.abs(q.pace) && q.go.t !== null && Math.abs(q.go.t - GLIDE.lead) < 0.01 && q.go.g && q.go.g?.left < q.last.g?.left - 1 && offGo(q, WA) < 1.5 && q.end.cat === cats[2] && q.end.g === null && Math.abs(q.end.b.left - q.home) < 0.6,
    'a finger that takes the board 250 px across in ten frames and lets go: the push goes on at the finger\'s pace, by the spring that begins at it, and a frame on in the very frame the finger lets go in, so no frame shows the two standing ("the cards are a little bit jerky")',
    `(the finger at ${Math.round(Math.abs(q.pace))} px a second, the push begins at ${q.go ? Math.round(q.go.v) : '?'}; ${q.go && q.go.g && q.last.g ? px(q.last.g?.left - q.go.g?.left, 1) : '?'} px on as it is let go; ${px(q.go ? offGo(q, WA) : NaN)} px off the spring at the most)`);
  ok(q.after.length > 3 && q.after[0].sigma === 0 && q.after[1].sigma === 0 && q.after.some((x) => x.sigma > 0) && q.end.sigma === 0, 'the frame such a push goes on in has nothing else to draw: the blur comes on in the frame after, and is off at the end', `(the blur in the first frames after the finger: ${q.after.slice(0, 5).map((x) => x.sigma).join(', ')} px)`);
  await xa.close();

  // ---- a phone
  const { ctx: xc, page: P } = await openBare(phone, 'k=333');
  await rest(P);
  await openBag(P, cats[1]);
  await P.waitForFunction(() => window.orbiflow.famous.state().slide.warm, null, { timeout: 4000 }).catch(() => null);
  const s0 = await fs(P);
  ok(s0.slide.warm === true && s0.slide.dear === false && s0.slide.thrift === false, 'while the hand rests on an open bag the trays of the kinds beside it are made, so a step finds the next one made; and of a browser that has pushed nothing yet, nothing is taken about its blur', `(made: ${s0.slide.warm}; slow at the blur: ${s0.slide.dear})`);
  w = await watch(P, 'ArrowRight', 60);
  await settled(P);
  const w2 = await watch(P, 'ArrowLeft'); bl = blurOf(w2);
  ok(w.dear === true && w.thrift === true && w2.thrift === true && w2.cat === cats[1] && bl.seen.length <= 1 && bl.turns <= 2, 'a push in which the frame that redrew the blur took 60 ms: this browser is taken to be slow at it, and from the next push on the blur is put on once and taken off once', `(slow: ${w.dear}; the next push at ${bl.seen.join(', ') || 'no'} px, redrawn ${bl.turns} times)`);
  await settled(P);
  // (a real finger, by the browser's own touches: the browser tells it to the key it came down on)
  const cdp = await xc.newCDPSession(P);
  const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' || type === 'touchCancel' ? [] : [{ x: Math.round(x), y: Math.round(y), id: 1 }] });
  const look = () => P.evaluate(() => {
    const dlg = document.getElementById('famous'), body = document.getElementById('famous-body'), board = document.getElementById('famous-list'), gh = body.querySelector('.famous-ghost'), o = body.getBoundingClientRect(), k = window.__key, s = window.orbiflow.famous.state();
    const ids = (root) => (root ? [...root.querySelectorAll('.famous-tile')].map((x) => x.dataset.id) : []), g = gh ? gh.getBoundingClientRect() : null, b = board.getBoundingClientRect();
    return { W: body.clientWidth, cat: s.cat, beside: s.slide.beside, drag: s.slide.drag, n: s.slide.n, ghosts: s.slide.ghosts, g: g ? g.left - o.left : null, gt: g ? g.top - o.top : null, b: b.left - o.left, bt: b.top - o.top, here: !!k && document.contains(k), framed: !!k && !!k.closest('.famous-ghost'), boarded: !!k && !!k.closest('#famous-list'), onBoard: ids(board), inFrame: ids(gh), frameHidden: gh ? gh.getAttribute('aria-hidden') : null, frameId: gh ? gh.id : null,
      head: [document.getElementById('famous-prev').getAttribute('aria-label'), document.getElementById('famous-next').getAttribute('aria-label'), getComputedStyle(dlg).getPropertyValue('--h0').trim()].join(' | '), scroll: body.scrollTop, transform: board.style.transform };
  });
  const spot = await P.evaluate(() => { const k = document.querySelector('#famous-list .famous-tile'), q = k.getBoundingClientRect(); window.__key = k; return { x: q.left + q.width / 2, y: q.top + q.height / 2 }; });
  const l0 = await look(), WP = l0.W;
  await touch('touchStart', spot.x, spot.y);
  for (let i = 1; i <= 7; i++) { await touch('touchMove', spot.x - 10 * i, spot.y + (i % 2)); await P.waitForTimeout(20); }
  await waitFrames(P, 2);
  const l1 = await look();
  ok(l1.beside === cats[2] && l1.cat === cats[1] && l1.head === l0.head && l1.g !== null && Math.abs(l1.g - l0.b + 70) < 1.5 && Math.abs(l1.b - l1.g - WP) < 1.5 && l1.drag === -70 && l1.onBoard.length > 0 && l1.onBoard.every((id) => kindOf(id) === cats[2]),
    'a finger that takes an open bag\'s board 70 px toward the next kind: that kind\'s board stands beside it from the first, a board\'s width on, and goes along; which kind is open, and the head with its arrows, are as they were until the finger lets go',
    `(the board ${l1.g === null ? '?' : px(l1.g - l0.b, 1)} px along; beside it ${l1.beside}, ${l1.onBoard.length} keys of ${[...new Set(l1.onBoard.map(kindOf))].join()}; the open kind ${l1.cat})`);
  ok(l1.here && l1.framed && !l1.boarded && l1.inFrame.length === l0.onBoard.length && l1.inFrame.every((id, i) => id === l0.onBoard[i]) && l1.frameHidden === 'true' && !l1.frameId,
    'the board under the finger is its own keys in a frame of their own, and no copy of them: the key the finger came down on is still on the page, so the finger\'s further moves are told (a touch is told to the thing it began on); no reader reads the frame',
    `(the key is ${l1.here ? 'on the page' : 'off the page'}, ${l1.framed ? 'in the frame' : 'not in the frame'}; ${l1.inFrame.length} keys in the frame)`);
  await P.waitForTimeout(500);                                               // (no sweep: held, and short of a third of the way)
  await touch('touchEnd'); await P.waitForTimeout(60); await settled(P);
  const l2 = await look();
  ok(l2.cat === cats[1] && l2.beside === null && l2.g === null && l2.ghosts === 0 && Math.abs(l2.b - l0.b) < 0.6 && l2.transform === '' && l2.here && l2.boarded && l2.onBoard.join() === l0.onBoard.join() && l2.n === l0.n && l2.head === l0.head,
    'let go there, the two go back, and the board is the open kind\'s again: its own keys on it, the very key the finger was on among them, in its place, and the frame is gone',
    `(${px(l2.b - l0.b, 1)} px off; ${l2.ghosts} frames left; the key is ${l2.boarded ? 'on the board' : 'not on the board'})`);
  // ---- a board that was scrolled goes along as it stood, and comes back scrolled as it was
  await P.setViewportSize({ width: 390, height: 460 }); await waitFrames(P, 3);
  const fat = await P.evaluate(() => { const cs = window.orbiflow.famous.tree().cats.filter((c) => c.n); let fat = cs[1]; for (const c of cs.slice(0, cs.length - 1)) if (c.n > fat.n) fat = c; return fat.id; });
  await openBag(P, fat);
  const more = await P.evaluate(() => { const b = document.getElementById('famous-body'); return b.scrollHeight - b.clientHeight; });
  if (more > 60) {
    await P.evaluate(() => { document.getElementById('famous-body').scrollTop = 50; }); await waitFrames(P, 2);
    const spot2 = await P.evaluate(() => { const o = document.getElementById('famous-body').getBoundingClientRect(); const k = [...document.querySelectorAll('#famous-list .famous-tile')].find((x) => { const q = x.getBoundingClientRect(); return q.top > o.top + 20 && q.bottom < o.bottom - 20; }); const q = k.getBoundingClientRect(); window.__key = k; return { x: q.left + q.width / 2, y: q.top + q.height / 2 }; });
    const m0 = await look();
    await touch('touchStart', spot2.x, spot2.y);
    for (let i = 1; i <= 7; i++) { await touch('touchMove', spot2.x - 10 * i, spot2.y + (i % 2)); await P.waitForTimeout(20); }
    await waitFrames(P, 2);
    const m1 = await look();
    await P.waitForTimeout(500);
    await touch('touchEnd'); await P.waitForTimeout(60); await settled(P);
    const m2 = await look();
    // (and a finger that wanders down as it goes across, in a room that has more than it shows: its moves are the board's alone)
    r = await finger(P, times(7, [-10, 4]), { lie: 750 }); q = read(r);
    const m3 = await look();
    ok(m0.scroll === 50 && m1.g !== null && Math.abs(m1.gt - m0.bt) < 1 && Math.abs(m1.g - m0.b + 70) < 1.5 && m1.beside !== null && m2.scroll === 50 && Math.abs(m2.bt - m0.bt) < 1 && m2.boarded && m2.beside === null && m2.cat === fat && q.moves.length === 7 && q.moves.every((x) => x.prevented && x.beside !== null) && q.end.cat === fat && m3.scroll === 50,
      'a board that was scrolled 50 px goes along under the finger at the height it stood at, and let go short of the way it is back scrolled as it was; the finger\'s moves are kept from the room, which has more than it shows here, so the room does not scroll under the two',
      `(it stood ${Math.round(m0.bt)} px from the room's top, and went along at ${m1.gt === null ? '?' : Math.round(m1.gt)}; back at ${Math.round(m2.bt)}, scrolled ${m2.scroll} px)`);
  } else { ok(false, 'a board that was scrolled goes along as it stood: the fullest bag has more than a screen of 460 px shows', `(${fat}: ${more})`); }
  await P.setViewportSize({ width: 390, height: 844 }); await waitFrames(P, 3);
  await openBag(P, cats[1]);
  // ---- fingers whose pace is known
  r = await finger(P, times(6, [-12, 0]), { lie: 750 }); q = read(r);                 // (held past a sweep's time, 700 ms: no sweep)
  const backFr = q.after.filter((x) => x.g !== null);
  ok(q.go && q.go.n === r[0].n && q.go.v === 0 && q.end.cat === q.was && q.was === cats[1] && backFr.length >= 5 && backFr.every((x, i) => i === 0 || x.g?.left >= backFr[i - 1].g?.left - 0.5) && offBack(q, WP) < 1.5 && q.end.g === null && Math.abs(q.end.b.left - q.home) < 0.6 && q.end.boarded && q.moves.filter((x) => Math.abs(x.x - r[0].x) >= 8).every((x) => x.prevented),
    'a board taken 72 px, held, and let go from rest goes back by the same spring, the next kind\'s board beside it all the way back; while the finger had it, its moves were kept from the page, so nothing scrolls meanwhile',
    `(${backFr.length} frames back, ${px(q.go ? offBack(q, WP) : NaN)} px off the spring at the most)`);
  r = await finger(P, times(10, [-14, 0]), { lie: 300 }); q = read(r);
  ok(q.go && q.next && q.go.n === r[0].n + 1 && q.go.v === 0 && q.go.t === 0 && q.go.cat === q.next && q.go.g && Math.abs(q.go.g?.left - q.last.g?.left) < 0.6 && q.go.inert === true && offGo(q, WP) < 1.5 && q.end.cat === q.next && q.end.g === null && Math.abs(q.end.b.left - q.home) < 0.6 && q.last.head === r[0].head && q.go.head !== r[0].head && q.end.head === q.go.head,
    'let go from rest past a third of the way (140 of 390 px), the push goes on from rest, from where the finger left the two; from then no press reaches the board that leaves, and the head\'s arrows are named for the kinds beside the new one',
    `(${px(q.go ? offGo(q, WP) : NaN)} px off the spring at the most; it begins at ${q.go ? Math.round(q.go.v) : '?'} px a second)`);
  r = await finger(P, times(6, [-12, 0])); q = read(r);
  ok(q.go && q.next && q.go.n === r[0].n + 1 && q.end.cat === q.next && q.held > -WP / 3 && q.go.v > 0.6 * Math.abs(q.pace) && q.go.v < 1.6 * Math.abs(q.pace) && q.go.t !== null && Math.abs(q.go.t - GLIDE.lead) < 0.01 && offGo(q, WP) < 1.5,
    'a quick sweep of 72 px, short of a third, goes on to the next kind as it did, and now at the finger\'s pace',
    `(the finger at ${Math.round(Math.abs(q.pace))} px a second, the push begins at ${q.go ? Math.round(q.go.v) : '?'})`);
  r = await finger(P, [...times(10, [-25, 0]), ...times(8, [12, 0])]); q = read(r);
  ok(q.go && q.go.n === r[0].n && q.end.cat === q.was && q.pace > GLIDE.turn && q.go.v > 0.6 * q.pace && q.held < -WP / 3 && offBack(q, WP) < 1.5 && q.end.g === null && Math.abs(q.end.b.left - q.home) < 0.6 && q.end.boarded,
    'a finger that goes 250 px toward the next kind, comes back 96 px and lets go while it comes back: the board goes back with it, at its pace, though it was let go past a third of the way and within a sweep\'s time (until now it went on to the next kind)',
    `(let go ${Math.round(-q.held)} px out, coming back at ${Math.round(q.pace)} px a second; the way back begins at ${q.go ? Math.round(q.go.v) : '?'}; it ends at ${q.end.cat})`);
  r = await finger(P, [...times(5, [-12, 0]), ...times(10, [12, 0])], { lie: 750 }); q = read(r);   // (held past a sweep's time)
  ok(q.next && q.prev && q.moves[4].beside === q.next && q.last.beside === q.prev && q.last.g && Math.abs(q.last.g?.left - q.home - 60) < 1.5 && Math.abs(q.last.b.left - q.last.g?.left + WP) < 1.5 && q.moves.every((x) => x.here && x.framed) && q.end.cat === q.was && q.end.g === null && q.end.boarded && Math.abs(q.end.b.left - q.home) < 0.6,
    'a finger that goes toward the next kind and then back past where it began: the kind before stands beside the board now, on its other side, and the key under the finger is the same key all the while; held there and let go, 60 px out, the two go back',
    `(beside it ${q.moves[4].beside}, then ${q.last.beside}; the board ${q.last.g ? px(q.last.g?.left - q.home, 1) : '?'} px along)`);
  r = await finger(P, times(6, [-12, 0]), { end: 'cancel' }); q = read(r);
  ok(q.go && q.go.n === r[0].n && q.end.cat === q.was && q.end.beside === null && q.end.g === null && q.end.boarded && Math.abs(q.end.b.left - q.home) < 0.6, 'a touch that the system takes away: the two go back, and the board is the open kind\'s again', `(it ends at ${q.end.cat}, ${px(q.end.b.left - q.home, 1)} px off)`);
  r = await finger(P, times(12, [0, 16])); q = read(r);
  const upFr = q.after.filter((x) => x.g !== null);
  ok(q.go && q.go.up === r[0].up + 1 && q.go.level === 0 && q.go.v > 0.6 * q.paceY && q.go.v < 1.6 * q.paceY && q.go.t !== null && Math.abs(q.go.t - GLIDE.lead) < 0.01 && q.go.g && q.go.g?.top > q.last.b.top + 1 && upFr.length >= 5 && upFr.every((x, i) => i === 0 || x.g?.top >= upFr[i - 1].g?.top - 0.5) && q.end.level === 0 && q.end.g === null,
    'a board pulled down and let go while it moves: the push up to the kinds goes on at the finger\'s pace too, a frame on in the frame the finger lets go in',
    `(the finger at ${Math.round(q.paceY)} px a second down, the push begins at ${q.go ? Math.round(q.go.v) : '?'}; ${q.go && q.go.g ? px(q.go.g?.top - q.last.b.top, 1) : '?'} px on as it is let go)`);
  await xc.close();
  { // (where less motion is asked for)
    const { ctx: rc, page: Q } = await openBare({ ...phone, reducedMotion: 'reduce' }, 'k=333');
    await rest(Q);
    await openBag(Q, cats[1]);
    r = await finger(Q, times(10, [-14, 0])); q = read(r);
    ok(q.moves.every((x) => x.beside === null && x.g === null) && Math.abs(q.last.b.left - q.home + 140) < 1.5 && q.go && q.go.cat === cats[2] && !q.go.on && q.go.g === null && Math.abs(q.go.b.left - q.home) < 0.6 && q.go.n === r[0].n,
      'where less motion is asked for the board goes alone under the finger, and let go past a third the next kind is there at once: no board beside it, no push',
      `(the board ${px(q.last.b.left - q.home, 1)} px along, alone; let go: ${q.go ? q.go.cat : '?'})`);
    await rc.close();
  }
}, 10);

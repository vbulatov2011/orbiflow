import { section, ok, waitFrames, openBare, state, rest } from '../harness.mjs';

// -- his note of Mon 7 Dec 2026, 14:15: "When I do fast swipes ... in the Jets view, it should ... incorporate the
// speed of my swipe, not just the amount. Right now, swiping slowly and swiping quickly gets the same reaction, so I
// need something if I do a fast swipe, it actually respects the force with which I swipe things." (He was on ∗× in
// the Jets, the pencil on, on a phone.) The pencil's push on the fluid is in proportion to the hand's speed, counted
// in widths of the picture a second, between two bounds (swipe-force.js).
section('his note of Mon 7 Dec 2026, 14:15: a fast stroke of the pencil pushes the fluid harder than a slow one of the same length', async () => {
  const phone = { viewport: { width: 448, height: 880 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
  const { ctx, page } = await openBare(phone, 'k=*x&print=jets');
  await page.waitForFunction(() => window.orbiflow.state().print === 'jets' && window.orbiflow.fluid().ready && window.orbiflow.fluid().active, null, { timeout: 20000 });
  await page.evaluate(() => window.orbiflow.setFluidMode('draw'));
  await rest(page);
  const b = await page.locator('#c2').boundingBox(), mid = [b.x + b.width / 2, b.y + b.height / 2], size = Math.min(b.width, b.height);
  const cdp = await ctx.newCDPSession(page);
  // (every event says when it happened, so that the hand's speed is the one meant here whatever the machine is doing)
  let clock = Date.now() / 1000 + 1;
  const touch = (type, touchPoints, dt) => { clock += dt / 1000; return cdp.send('Input.dispatchTouchEvent', { type, touchPoints, timestamp: clock }); };
  const painted = () => page.evaluate(() => window.orbiflow.painted());
  const fx = (v, n = 0) => (Number.isFinite(v) ? v.toFixed(n) : String(v));      // (a number that is missing is said, not thrown on)
  /** One stroke 240 px long across the middle, at `y` px under it, in `n` moves `ms` apart; what the pencil reports when it is over. */
  const stroke = async (y, n, ms) => {
    const was = await painted();
    const at = (i) => [{ x: mid[0] - 120 + (240 * i) / n, y: mid[1] + y, id: 1 }];
    await touch('touchStart', at(0), 400); await waitFrames(page, 2);
    for (let i = 1; i <= n; i++) { await touch('touchMove', at(i), ms); if (i % 4 === 0) await waitFrames(page, 1); }
    await waitFrames(page, 3);
    const mid1 = await painted();
    await touch('touchEnd', [], 8); await waitFrames(page, 3);
    const now = await painted();
    return { force: mid1.force, speed: mid1.speed, splats: now.splats - was.splats, strokes: now.strokes - was.strokes, radius: now.radius };
  };
  const slow = await stroke(-60, 24, 80);      // 240 px in 1.92 s: 125 px a second
  const even = await stroke(0, 24, 10000 / size);   // (a width of the picture a second: each move 10 px, the time a width takes over the moves in it)
  const fast = await stroke(60, 12, 5);        // 240 px in 60 ms: 4000 px a second
  const st = await state(page);
  ok(/^[*∗]×$/.test(st.sig) && st.print === 'jets' && slow.strokes === 1 && fast.strokes === 1 && slow.splats > 4 && fast.splats > 4,
    '∗× in the Jets with the pencil on, on a phone: a finger draws a stroke 240 px long slowly, and again in a flick',
    `(${slow.splats} splats in 1.9 s, ${fast.splats} in 60 ms; the picture is ${size.toFixed(0)} px across)`);
  ok(slow.force === 0.4 && fast.force === 4,
    'the slow stroke pushes the fluid 0.4 times as hard as a stroke did, the flick 4 times: ten times apart (they pushed alike)',
    `(the hand at ${fx(slow.speed)} px a second pushes ${slow.force}; at ${fx(fast.speed)}, ${fast.force})`);
  ok(Math.abs(even.force - 1) < 0.03 && Math.abs(even.speed - size) < 0.03 * size,
    '... and a stroke that crosses the picture\'s width in a second pushes as a stroke did',
    `(${fx(even.speed)} px a second on ${size.toFixed(0)} px: ${fx(even.force, 3)})`);
  ok(slow.radius > 0 && Math.abs(slow.radius - fast.radius) < 1e-9, '... the ink is laid as wide at either speed', `(a radius of ${fx(slow.radius, 4)} and of ${fx(fast.radius, 4)})`);
  // the speed is the hand's of the last moment: a stroke that begins slowly and ends in a flick pushes at its end as
  // the flick does, and one that begins as a flick and ends slowly, as the slow one
  /** A stroke of two parts, each of `n` moves of `dx` px `ms` apart, at `y` px under the middle: the push as it ends. */
  const twoPart = async (y, a, b2) => {
    let x = mid[0] - 150;
    const at = () => [{ x, y: mid[1] + y, id: 1 }];
    await touch('touchStart', at(), 400); await waitFrames(page, 2);
    for (const part of [a, b2]) for (let i = 0; i < part.n; i++) { x += part.dx; await touch('touchMove', at(), part.ms); }
    await waitFrames(page, 3);
    const p = await painted();
    await touch('touchEnd', [], 8); await waitFrames(page, 3);
    return p;
  };
  const SLOW = { n: 6, dx: 10, ms: 80 }, FLICK = { n: 12, dx: 20, ms: 5 };     // (125 px a second; 4000 px a second for 60 ms)
  const rising = await twoPart(-150, SLOW, FLICK), falling = await twoPart(150, FLICK, SLOW);
  ok(rising.force === 4 && falling.force === 0.4,
    '... the speed is the hand\'s of the last moment: a stroke that begins slowly and ends in a flick pushes at its end as the flick, and one that begins as a flick and ends slowly as the slow one',
    `(slow, then a flick of 60 ms: ${fx(rising.speed)} px a second, pushed ${rising.force}; a flick, then slow for half a second: ${fx(falling.speed)} px a second, pushed ${falling.force})`);
  // a flick that ends in the instant of its last move (a pointer's events made in the page, each saying when it
  // happened): the whole of it is laid once the finger has lifted, and with the flick's push
  const snap = await page.evaluate(() => {
    const c = document.getElementById('c2'), b = c.getBoundingClientRect(), was = window.orbiflow.painted();
    let t = performance.now() + 5000;
    const ev = (type, x, y, dt) => {
      t += dt;
      const e = new PointerEvent(type, { pointerId: 9, pointerType: 'pen', isPrimary: true, clientX: x, clientY: y, bubbles: true, cancelable: true, buttons: type === 'pointerup' ? 0 : 1 });
      Object.defineProperty(e, 'timeStamp', { value: t });
      c.dispatchEvent(e);
    };
    const x0 = b.left + b.width / 2 - 120, y = b.top + b.height / 2 + 110;
    ev('pointerdown', x0, y, 0);
    for (let i = 1; i <= 8; i++) ev('pointermove', x0 + 30 * i, y, 6);
    const mid1 = window.orbiflow.painted();
    ev('pointerup', x0 + 240, y, 2);
    const lifted = window.orbiflow.painted();
    // (since his note of Mon 7 Dec 2026, 22:11 a stroke in the Jets takes its colour from the picture, and waits a
    //  frame or a few for it: what it drew meanwhile is laid when the colour comes, here after the pointer has lifted)
    return new Promise((done) => {
      let k = 0;
      const tick = () => {
        const now = window.orbiflow.painted();
        if (now.waiting === 0 || ++k > 60) { done({ before: mid1.splats - was.splats, atLift: lifted.splats - was.splats, waited: lifted.waiting, frames: k, splats: now.splats - was.splats, force: now.force, speed: now.speed }); return; }
        requestAnimationFrame(tick);
      };
      tick();
    });
  });
  await rest(page);
  ok(snap.before === 0 && snap.atLift === 0 && snap.waited === 1 && snap.frames >= 1 && snap.frames <= 12 && snap.splats > 4 && snap.force === 4 && Math.abs(snap.speed - 5000) < 5,
    '... a flick that ends in the instant of its last move is laid whole, with the flick\'s push, when its colour has come: a frame or a few after the pointer lifts',
    `(${snap.splats} splats ${snap.frames} frames after it lifted, none before; ${fx(snap.speed)} px a second, pushed ${snap.force})`);
  // a finger that flicks and then stands still while Play moves the picture under it draws a trail: the trail is
  // the picture's motion, not the hand's, and it is laid with the push a stroke always had (not the flick's)
  const still = (i) => [{ x: mid[0] - 60 + 30 * Math.min(i, 4), y: mid[1] - 100, id: 1 }];
  await touch('touchStart', still(0), 400);
  for (let i = 1; i <= 4; i++) await touch('touchMove', still(i), 6);
  await waitFrames(page, 3);
  const pf = await painted();
  await page.evaluate(() => window.orbiflow.goOn(true));
  await page.waitForTimeout(700);
  const p1 = await painted();
  await touch('touchEnd', [], 8); await waitFrames(page, 2);
  await page.evaluate(() => window.orbiflow.goOn(false)); await rest(page);
  ok(pf.force === 4 && p1.splats > pf.splats && p1.force === 1,
    '... a finger that flicks and then stands still while Play moves the picture under it: the flick pushes as a flick, the trail drawn after it with the push a stroke always had',
    `(the flick pushed ${pf.force}; ${p1.splats - pf.splats} splats of the trail, pushed ${p1.force})`);
  await ctx.close();
}, 2);

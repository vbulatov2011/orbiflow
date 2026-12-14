import { section, ok, settled, openBare } from '../harness.mjs';

// ---- His note of Wed 9 Dec 2026, 10:56: "The swipes for the catalog cards. The swipes only work if I'm, uh, on empty
// space and if I'm hovering. Uh, well, now it's working. Now it's not working. So the swipes are inconsistent. I just
// swiped right on my iPad, and then when I swiped l- left, it didn't respond, so that needs to be fixed".
// A swipe of two fingers on a trackpad that was taken has a tail (the trackpad's momentum, for a second and more), and
// the catalog waited for the tail to stop for 120 ms before it would take another: a swipe begun sooner than that
// after the tail (fingers that come down stop a tail) was read as more of it, and did nothing. The tail is read now
// (src/wheel-tail.js): a swipe that shows in it, the other way or a new push, is taken.
// The fingers here are a trackpad's: wheel events sent on a clock of their own through the browser's own input
// (CDP Input.dispatchMouseEvent), each stamped with its own time, and not waiting for the page to take the one before.
// (Playwright's mouse.wheel waits for the page each time: on a busy machine its flick has holes in it that no
// trackpad's has, and they read as pauses.)
section('his note of Wed 9 Dec 2026, 10:56: in the catalog a swipe of two fingers on a trackpad answers every time: one begun in the tail of the last is taken, back or again the same way; one flick is one step, however long its tail and however busy the page', async () => {
  const DESK = { viewport: { width: 1540, height: 929 }, deviceScaleFactor: 1 };
  /** A trackpad: its own clock. send(plan): plan = [[deltaX, ms since the one before], ...]; rest(ms): nothing for so long. */
  const trackpad = (cdp, at) => {
    let due = performance.now() + 30, sum = 0, n = 0;
    const epoch0 = Date.now() / 1000 - performance.now() / 1000;
    const until = async () => { const wait = due - performance.now(); if (wait > 0) await new Promise((r) => setTimeout(r, wait)); };
    return {
      async send(plan) {
        for (const [dx, dt] of plan) {
          due += dt; await until();
          sum += dx; n++;
          cdp.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: at.x, y: at.y, deltaX: dx, deltaY: 0, timestamp: epoch0 + due / 1000 }).catch(() => {});
        }
      },
      async rest(ms) { due += ms; await until(); },
      sent: () => ({ sum, n }),
    };
  };
  /** A flick: a stroke of n events of px, 8 ms apart, then a tail from 0.8 px that fades by `fade` an event, 16 ms apart, down to a pixel, or cut after `cut` ms (fingers that come down again stop it). */
  const flick = (dir, { n = 9, px = 34, fade = 0.93, cut = Infinity } = {}) => {
    const out = [];
    for (let i = 0; i < n; i++) out.push([dir * px, 8]);
    let t = 0;
    for (let d = px * 0.8; d >= 1 && t < cut; d *= fade, t += 16) out.push([dir * Math.round(d), 16]);
    return out;
  };
  const openCat = async (kind = 'rosettes') => {
    const { ctx, page } = await openBare(DESK, 'k=3333');
    await settled(page);
    await page.evaluate((kind) => { const f = window.orbiflow.famous; f.open(); f.go(kind); }, kind);
    await page.waitForTimeout(500);
    await page.waitForFunction(() => { const s = window.orbiflow.famous.state().slide; return !s.on && !s.ghosts && !s.beside; }, null, { timeout: 8000 });
    // (what the page is handed: each event's own time, its deltaX, when it came, and the kind that was open as it came)
    const at = await page.evaluate(() => {
      const r = document.querySelector('.famous-body').getBoundingClientRect();
      window.__w = [];
      window.addEventListener('wheel', (e) => window.__w.push([e.timeStamp, e.deltaX, performance.now(), window.orbiflow.famous.state().cat]), { capture: true, passive: true });
      return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width };
    });
    return { ctx, page, pad: trackpad(await ctx.newCDPSession(page), at), width: at.w };
  };
  /** Once all of it is handed over (the sums agree) and the boards are at rest: the kind that is open, and what the page was handed. */
  const after = async (page, pad, ms = 500) => {
    const want = pad.sent();
    let got = null;
    for (let k = 0; k < 100; k++) {
      got = await page.evaluate(() => ({ n: window.__w.length, sum: window.__w.reduce((a, e) => a + e[1], 0), late: Math.round(Math.max(0, ...window.__w.map((e) => e[2] - e[0]))), big: Math.round(Math.max(0, ...window.__w.map((e) => Math.abs(e[1])))) }));
      if (Math.abs(got.sum - want.sum) < 1) break;
      await page.waitForTimeout(50);
    }
    await page.waitForTimeout(ms);
    await page.waitForFunction(() => { const s = window.orbiflow.famous.state().slide; return !s.on && !s.ghosts && !s.beside; }, null, { timeout: 8000 }).catch(() => null);
    await page.waitForTimeout(120);
    const st = await page.evaluate(() => { const f = window.orbiflow.famous.state(); return { cat: f.cat, beside: f.slide.beside, on: f.slide.on }; });
    return { ...st, all: Math.abs(got.sum - want.sum) < 1, late: got.late, text: `sent ${want.n} events, handed ${got.n}${Math.abs(got.sum - want.sum) < 1 ? '' : ` (NOT ALL OF IT: ${Math.round(got.sum)} of ${want.sum} px)`}, the latest ${got.late} ms late` };
  };
  /** The kind that was open as the first event of the page's k-th stretch of one sign came (stretch 0: the first swipe). */
  const openAt = (page, k) => page.evaluate((k) => { let n = -1, sign = 0; for (const e of window.__w) { const sg = Math.sign(e[1]); if (sg && sg !== sign) { sign = sg; n++; if (n === k) return e[3]; } } return null; }, k);
  /** Frame by frame from here on: the kind that is open, whether a push is on its way, the kind beside the board under fingers, the push's time. */
  const watchFrames = (page) => page.evaluate(() => { window.__tl = []; const tick = () => { const s = window.orbiflow.famous.state(); window.__tl.push([performance.now(), s.cat, !!s.slide.on, s.slide.beside, s.slide.ms]); requestAnimationFrame(tick); }; requestAnimationFrame(tick); });
  /** Of that record: from the frame the step to `mid` is seen to the frame the next step is: how long, against the push's own time, and whether a board was drawn out under the fingers meanwhile. */
  const pushOf = async (page, mid) => {
    const tl = await page.evaluate(() => window.__tl);
    const i1 = tl.findIndex((e) => e[1] === mid), i2 = i1 < 0 ? -1 : tl.findIndex((e, i) => i > i1 && e[1] !== mid), end = i2 > i1 ? i2 : tl.length;
    const pushMs = i1 >= 0 ? Math.max(...tl.slice(i1, Math.min(end, i1 + 4)).map((e) => e[4] || 0)) : 0, between = i2 > i1 ? tl[i2][0] - tl[i1][0] : null;
    const drawn = i1 >= 0 && tl.slice(i1, end).some((e) => e[3]), onFor = i1 >= 0 ? tl.slice(i1, end).filter((e) => e[2]).length : 0;
    return { pushMs, between, drawn, onFor, waited: pushMs > 100 && between !== null && between >= 0.8 * pushMs && !drawn, text: `the push on: ${Math.round(pushMs)} ms; the next step seen ${between === null ? 'never' : Math.round(between) + ' ms'} after it began; a board drawn out meanwhile: ${drawn}; frames with the push on its way: ${onFor}` };
  };
  /** A scenario, and once more if it went wrong on a machine that was behind (events over 150 ms late: the page's own timers ran between them). */
  const twice = async (run) => { let r = await run(); if (!r.pass && r.late > 150) { const first = r.late; r = await run(); r.text += `; second try: in the first the machine was ${first} ms behind`; } return r; };

  // 0. the fingers themselves: the page is handed the events with the times they were stamped with
  {
    const { ctx, page, pad } = await openCat();
    await pad.send(flick(1, { cut: 300 }));
    const a = await after(page, pad);
    const w = await page.evaluate(() => window.__w.map((e) => [e[0], e[1]]));
    const gaps = w.slice(1).map((e, i) => e[0] - w[i][0]), off = gaps.map((g) => Math.abs(g - 8 * Math.round(g / 8)));
    const good = a.all && w.length >= 8 && gaps.every((g) => g > 4 && g < 60) && Math.max(...off) < 2;
    ok(good, 'the fingers are a trackpad\'s: the browser hands the page the wheel events with the times they were stamped with, 8 and 16 ms apart (or two as one), whenever it hands them', `(${a.text}; between stamps ${Math.round(Math.min(...gaps))} to ${Math.round(Math.max(...gaps))} ms, off a multiple of 8 by ${Math.max(...off).toFixed(1)} ms at most)`);
    ok(a.cat === 'friezes', 'one swipe on is one step', `(rosettes -> ${a.cat})`);
    await ctx.close();
    if (!good) return;
  }
  // 1. a swipe on, its tail stopped, and a swipe back
  for (const [cut, gap] of [[150, 40], [450, 40], [900, 40], [150, 200]]) {
    const r = await twice(async () => {
      const { ctx, page, pad } = await openCat();
      await pad.send(flick(1, { cut }));
      await pad.rest(gap);
      await pad.send(flick(-1));
      const a = await after(page, pad), k1 = await openAt(page, 1);
      await ctx.close();
      return { pass: k1 === 'friezes' && a.cat === 'rosettes', late: a.late, text: `rosettes -> ${k1} -> ${a.cat}; ${a.text}` };
    });
    ok(r.pass, `a swipe on, its tail stopped after ${cut} ms, and ${gap} ms later a swipe back: there and back`, `(${r.text})`);
  }
  // 2. on, and on again
  {
    const r = await twice(async () => {
      const { ctx, page, pad } = await openCat();
      await pad.send(flick(1, { cut: 300 }));
      await pad.rest(40);
      await pad.send(flick(1));
      const a = await after(page, pad), k1 = await openAt(page, 0);
      await ctx.close();
      return { pass: a.cat === 'wallpapers', late: a.late, text: `${k1} -> ${a.cat}; ${a.text}` };
    });
    ok(r.pass, 'two swipes the same way, the second begun 40 ms after the first one\'s tail was stopped, are two steps', `(${r.text})`);
  }
  {
    const r = await twice(async () => {
      const { ctx, page, pad } = await openCat('spherical');
      const seen = [];
      for (let k = 0; k < 3; k++) { await pad.send(flick(1, { cut: k < 2 ? 350 : Infinity })); await pad.rest(60); }
      const a = await after(page, pad);
      // (the kind that was open as each swipe began: the tail's events and the next stroke's have one sign, so the
      //  swipes are told by the waits between their stamps, 60 ms and more)
      const starts = await page.evaluate(() => window.__w.filter((e, i) => !i || e[0] - window.__w[i - 1][0] > 50).map((e) => e[3]));
      seen.push(...starts, a.cat);
      await ctx.close();
      return { pass: seen.join() === 'spherical,rosettes,friezes,wallpapers', late: a.late, text: `${seen.join(' -> ')}; ${a.text}` };
    });
    ok(r.pass, 'three swipes on, each begun 60 ms after the last one\'s tail was stopped, are three steps', `(${r.text})`);
  }
  {
    const r = await twice(async () => {
      const { ctx, page, pad } = await openCat();
      for (let k = 0; k < 5; k++) { await pad.send(flick(k % 2 ? -1 : 1, { cut: 250 })); await pad.rest(40); }
      const a = await after(page, pad);
      const seen = [];
      for (let k = 0; k < 5; k++) seen.push(await openAt(page, k));
      seen.push(a.cat);
      await ctx.close();
      return { pass: seen.join() === 'rosettes,friezes,rosettes,friezes,rosettes,friezes', late: a.late, text: `${seen.join(' -> ')}; ${a.text}` };
    });
    ok(r.pass, 'back and forth five times, each swipe begun 40 ms after the last one\'s tail was stopped: five steps', `(${r.text})`);
  }
  // 3. one flick is one step
  {
    const r = await twice(async () => {
      const { ctx, page, pad } = await openCat();
      await pad.send(flick(1, { n: 12, px: 60, fade: 0.96 }));
      const a = await after(page, pad);
      await ctx.close();
      return { pass: a.cat === 'friezes', late: a.late, text: `rosettes -> ${a.cat}; ${a.text}` };
    });
    ok(r.pass, 'one hard flick with a tail of over a second and a half is one step', `(${r.text})`);
  }
  for (const dip of [[10], [8, 12]]) {
    const r = await twice(async () => {
      const { ctx, page, pad } = await openCat();
      const plan = [];
      for (let i = 0; i < 9; i++) plan.push([34, 8]);
      for (const d of dip) plan.push([d, 8]);
      for (let d = 30; d >= 1; d *= 0.95) plan.push([Math.round(d), 12]);
      await pad.send(plan);
      const a = await after(page, pad);
      await ctx.close();
      return { pass: a.cat === 'friezes', late: a.late, text: `rosettes -> ${a.cat}; ${a.text}` };
    });
    ok(r.pass, `fingers that leave with a slow event or two (${dip.join(', ')} px) before the momentum sets in at the stroke's pace: one step`, `(${r.text})`);
  }
  // 4. a busy page: its thread is held in the middle of a long tail, well after the swipe was taken (the cooldown over)
  for (const hold of [400, 700]) {
    const { ctx, page, pad } = await openCat();
    const plan = flick(1, { n: 12, px: 60, fade: 0.96 });
    await pad.send(plan.slice(0, 50));
    page.evaluate((hold) => { const t = performance.now(); while (performance.now() - t < hold); }, hold).catch(() => {});
    await pad.send(plan.slice(50));
    const a = await after(page, pad);
    ok(a.cat === 'friezes' && a.late >= hold * 0.75, `a page whose thread is held for ${hold} ms in the middle of a flick's tail is handed what came meanwhile late: still one step`, `(rosettes -> ${a.cat}; ${a.text})`);
    await ctx.close();
  }
  // 5. a tail that ran out; 300 ms; two fingers drag slowly on: followed from the first (a slow drag is never waited out)
  {
    const r = await twice(async () => {
      const { ctx, page, pad } = await openCat();
      await pad.send(flick(1));
      await pad.rest(300);
      const plan = []; for (let i = 0; i < 40; i++) plan.push([2, 16]);
      await pad.send(plan.slice(0, 20));
      // (the kind beside the board as the drag's later events come: read by the page itself as they come)
      await page.evaluate(() => { window.__b = []; window.addEventListener('wheel', () => window.__b.push(window.orbiflow.famous.state().slide.beside), { capture: true, passive: true }); });
      await pad.send(plan.slice(20));
      const a = await after(page, pad, 300), beside = await page.evaluate(() => window.__b);
      await ctx.close();
      return { pass: beside.length > 5 && beside.slice(2).every((b) => b === 'wallpapers') && a.cat === 'wallpapers', late: a.late, text: `under the fingers the kind beside the board: ${[...new Set(beside)].join(', ')}; let go after 80 px: ${a.cat}; ${a.text}` };
    });
    ok(r.pass, 'after a tail that ran out and 300 ms, a slow drag of two fingers (2 px an event) is followed, the next kind beside the board, and let go past a sweep\'s length it is a step', `(${r.text})`);
  }
  // 7. a gentle swipe never comes 0.35 of the room: it is taken as its tail runs out, half a second and more after the
  //    fingers left, which is about when the next swipe is made. (The lock heard nothing for 380 ms after a swipe was
  //    taken.) The swipe here comes a fifth of the room, whatever the room: its stroke and its tail are 16.4 of its step.
  for (const [dir, want] of [[1, 'wallpapers'], [-1, 'rosettes']]) {
    const r = await twice(async () => {
      const { ctx, page, pad, width } = await openCat();
      await watchFrames(page);
      const px = Math.max(6, Math.round(0.2 * width / 16.4)), gentle = flick(1, { n: 5, px });
      await pad.send(gentle);
      await pad.rest(150);
      await pad.send(flick(dir));
      const a = await after(page, pad);
      // (the kind that was open as the second swipe's first event came: the first after a wait of 100 ms and more
      //  between stamps; and whether the first was taken only after its last event, as its stream ended)
      const seen = await page.evaluate(() => { const i = window.__w.findIndex((e, k) => k && e[0] - window.__w[k - 1][0] > 100); return i < 0 ? null : { first: window.__w[i][3], atEnd: window.__w.slice(0, i).every((e) => e[3] === 'rosettes') }; });
      const push = await pushOf(page, 'friezes');
      await ctx.close();
      const far = gentle.reduce((q, e) => q + e[0], 0);
      return { pass: !!seen && seen.first === 'friezes' && seen.atEnd && a.cat === want, late: a.late, text: `a swipe of ${far} px in a room of ${Math.round(width)}, taken after its last event: ${seen ? seen.atEnd : '?'}; rosettes -> ${seen ? seen.first : '?'} -> ${a.cat}; ${a.text}`, push };
    });
    ok(r.pass, `a gentle swipe is taken as its tail runs out; a swipe ${dir > 0 ? 'on' : 'back'} begun 150 ms after its last event, as the push begins, is taken when the push is at rest`, `(${r.text})`);
    ok(r.pass && r.push.waited, 'and not before: the first one\'s push runs its time, and no board is drawn out of it under the fingers', `(${r.push.text})`);
  }
  // 6. a swipe made, and over, while the last push is still on its way
  for (const [px, want, what] of [[30, 'rosettes', 'a quick stroke of 240 px back with no tail to it, made while the push is on its way, goes back once the push is at rest'], [4, 'friezes', 'a twitch of 32 px back while the push is on its way does nothing']]) {
    const r = await twice(async () => {
      const { ctx, page, pad } = await openCat();
      await watchFrames(page);
      await pad.send(flick(1, { cut: 60 }));
      await pad.rest(30);
      const plan = []; for (let i = 0; i < 8; i++) plan.push([-px, 8]);
      await pad.send(plan);
      const a = await after(page, pad), k1 = await openAt(page, 1);
      const push = await pushOf(page, 'friezes');
      await ctx.close();
      return { pass: k1 === 'friezes' && a.cat === want, late: a.late, text: `rosettes -> ${k1} -> ${a.cat}; ${a.text}`, push };
    });
    ok(r.pass, what, `(${r.text})`);
    if (px === 30) ok(r.pass && r.push.waited, 'and not before: the push on runs its time, no board is drawn out of it under the fingers, and the step back begins when it is at rest', `(${r.push.text})`);
  }
}, 14);

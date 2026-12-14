import { contextOf, pick as pickDevices } from '../../lib/devices.mjs';
import { section, errors, ok, waitFrames, openBare, rest } from '../harness.mjs';

// ---- Draw keeps what was on the screen (his ask of Sat 12 Dec 2026, 21:20: "there is an extra button called
// 'Solve,' which does the Newton steps and solves for the orbit") ----
// A review of the print on Mon 14 Dec 2026 found three ways in which the drawing he came back to was not the one he
// left: a slow cannon that Solve had closed stood open after the page was loaded again (Solve kept the ball's speed
// and gave it a life of 50 periods and more; the store read 48); such a cannon had hundreds of balls in the air; and
// a save the browser refused said nothing. The rules are swept in test/draw-limits.test.js (every surface of the
// catalogue, slow balls and fast ones, one a period to twelve). Here the page itself, on one surface of each kind,
// with a ball that flies a few hundredths of a unit: a cannon stood by a drag of a few pixels in a picture four
// times enlarged.
section('Draw keeps what was on the screen: a cannon Solve has closed is closed when the page is loaded again, its balls are no more than stay in the air, and a drawing the browser did not keep is said in the bar', async () => {
  const err0 = errors.length;
  const [laptop] = pickDevices('laptop');
  const wrong = [], said = [], tops = [];
  for (const sig of ['*237', '*632', '*532']) {
    const { ctx, page: P } = await openBare(contextOf(laptop), `k=${encodeURIComponent(sig)}&print=draw&marks=0&z=4`);
    const ready = () => P.waitForFunction(() => { const d = window.orbiflow && window.orbiflow.draw && window.orbiflow.draw(); return d && d.on && d.ui && d.ui.sig; }, null, { timeout: 30000 });
    await ready();
    await rest(P);
    const mid = await P.evaluate(() => { const r = document.getElementById('c2').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
    const cannons = () => P.evaluate(() => window.orbiflow.drawDo('items').filter((x) => x.type === 'cannon').map((c) => ({ n: c.n, life: c.life, speed: c.speed })));
    const ui = () => P.evaluate(() => window.orbiflow.draw().ui);
    // (a cannon by a drag of six pixels: its ball flies four times as far, 24 px of a picture four times enlarged)
    const stand = async (dx, dy) => {
      await P.evaluate(() => { window.orbiflow.drawDo('tool', 'cannon'); window.orbiflow.drawDo('set', { balls: 2 }); });
      await P.mouse.move(mid[0] + dx, mid[1] + dy); await P.mouse.down(); await waitFrames(P, 2);
      await P.mouse.move(mid[0] + dx + 3, mid[1] + dy + 1); await waitFrames(P, 1);
      await P.mouse.move(mid[0] + dx + 6, mid[1] + dy + 2); await waitFrames(P, 1);
      await P.mouse.up(); await waitFrames(P, 3);
    };
    await P.evaluate(() => window.orbiflow.drawDo('clear'));
    await stand(0, 0);
    const c0 = await cannons();
    const res = await P.evaluate(() => window.orbiflow.drawDo('solve', { show: false }));
    await waitFrames(P, 3);
    const c1 = await cannons(), u1 = await ui();
    // The page loaded again, a moment later: the store's 400 ms are over.
    await P.waitForTimeout(700);
    await P.reload({ waitUntil: 'load' });
    await ready();
    await waitFrames(P, 4);
    const c2 = await cannons(), u2 = await ui();
    const same = c1.length === 1 && c2.length === 1 && c2[0].life === c1[0].life && c2[0].speed === c1[0].speed && c2[0].n === c1[0].n;
    if (!(c0.length === 1 && res && res.closed === 1 && res.failed === 0 && u1.closed === 1 && u1.open === 0 && same && u2.closed === 1 && u2.open === 0 && c1[0].n * c1[0].life <= 36 + 1e-9)) {
      wrong.push(`${sig}: ${c0.length} cannon stood (its ball flying ${c0[0] ? c0[0].speed.toFixed(4) : '?'}); Solve closed ${res ? res.closed : '?'} and failed ${res ? res.failed : '?'}; then ${u1.closed} closed and ${u1.open} open, a life of ${c1[0] ? c1[0].life : '?'}; loaded again ${u2.closed} closed and ${u2.open} open, a life of ${c2[0] ? c2[0].life : '?'}`);
    }
    said.push(`${sig}: a ball flying ${c0[0] ? c0[0].speed.toFixed(3) : '?'} a period closed with a life of ${c1[0] ? c1[0].life : '?'} periods (${c1[0] ? (c1[0].n * c1[0].life).toFixed(1) : '?'} in the air), ${u2.closed} closed after the reload`);

    // The Balls of a chosen cannon: the key goes as far as leaves no more than 36 in the air, and says why it stops.
    await stand(40, 30);
    await P.evaluate(() => window.orbiflow.drawDo('solve', { show: false }));
    await waitFrames(P, 3);
    const picked = (await ui()).picked;
    const mine = () => P.evaluate((id) => { const c = window.orbiflow.drawDo('items').find((x) => x.id === id); return c ? { n: c.n, life: c.life } : null; }, picked);
    const b0 = await mine();
    let presses = 0;
    while (presses < 12 && !(await P.evaluate(() => document.querySelector('#draw-bar [aria-label="Balls: more"]').disabled))) { await P.click('#draw-bar [aria-label="Balls: more"]'); presses++; await waitFrames(P, 1); }
    const b1 = await mine();
    const key = await P.evaluate(() => { const k = document.querySelector('#draw-bar [aria-label="Balls: more"]'); return { off: k.disabled, why: k.title || '' }; });
    const most = b1 ? Math.max(b0.n, Math.min(8, Math.floor(36 / b1.life + 1e-9))) : -1;
    if (!(b0 && b1 && key.off && b1.n === most && b1.n * b1.life <= 36 + 1e-9 && (most === 8 ? key.why === '' : key.why.length > 10))) {
      wrong.push(`${sig}: the Balls of a cannon whose balls last ${b0 ? b0.life : '?'} periods went from ${b0 ? b0.n : '?'} to ${b1 ? b1.n : '?'} (${b1 ? b1.life : '?'} periods each then), where ${most} is the most; the key ${key.off ? 'stopped' : 'did not stop'}, saying "${key.why}"`);
    }
    tops.push(`${sig}: ${b1 ? b1.n : '?'} of a life of ${b1 ? b1.life : '?'}`);

    // A save the browser refuses is said, and is unsaid by the next one it takes.
    if (sig === '*632') {
      await P.evaluate(() => {
        window.__setItemWas = Storage.prototype.setItem;
        Storage.prototype.setItem = function () { throw new DOMException('The quota has been exceeded.', 'QuotaExceededError'); };
        window.orbiflow.drawDo('tool', 'pen');
      });
      await P.mouse.move(mid[0] - 120, mid[1] + 90); await P.mouse.down(); await waitFrames(P, 2);
      await P.mouse.move(mid[0] - 60, mid[1] + 110); await waitFrames(P, 1);
      await P.mouse.up();
      await P.waitForTimeout(700);
      const n1 = await ui();
      const seen = await P.evaluate(() => { const e = document.querySelector('#draw-bar .draw-lost'); if (!e) return { text: '', shown: false, title: '' }; const r = e.getBoundingClientRect(); return { text: e.textContent, shown: !e.hidden && r.width > 0 && r.height > 0 && r.right <= window.innerWidth + 0.5 && r.bottom <= window.innerHeight + 0.5, title: e.title || '' }; });
      await P.evaluate(() => { Storage.prototype.setItem = window.__setItemWas; window.orbiflow.drawDo('undo'); });
      await P.waitForTimeout(700);
      const n2 = await ui();
      const gone = await P.evaluate(() => { const e = document.querySelector('#draw-bar .draw-lost'); return !!e && e.hidden; });
      ok(n1.notKept === 'full' && n1.notKeptShown && seen.shown && seen.text === 'not kept' && seen.title.length > 20 && n2.notKept === '' && gone,
        'a drawing the browser would not keep is said in the bar ("not kept", with the reason behind it), inside the window, and the word goes with the next save that is taken',
        `(with a full store: "${n1.notKept}", ${seen.shown ? 'shown' : 'not shown'} as "${seen.text}"; after the next save: "${n2.notKept}", ${gone ? 'gone' : 'still there'})`);
    }
    await ctx.close();
  }
  ok(wrong.length === 0, 'on a hyperbolic surface, a flat one and a sphere, a cannon whose ball flies a few hundredths of a unit is closed by Solve with a life the drawing keeps: loaded again it has the same life and speed and is closed still, with no more than 36 balls in the air',
    wrong.length ? wrong.join('; ') : said.join('; '));
  ok(!wrong.some((w) => w.includes('the Balls')), 'the Balls of a chosen cannon go as far as leaves no more than 36 in the air and no farther, and the key that stops short of eight says why', tops.join('; '));
  ok(errors.length === err0, 'and nothing is logged', errors.slice(err0, err0 + 3).join(' | '));
}, 9);

import { contextOf, pick as pickDevices } from '../../lib/devices.mjs';
import { section, errors, ok, waitFrames, openBare, inkTo, rest } from '../harness.mjs';

section('his note of Sat 12 Dec 2026, 21:40, on × with one colour step ("I\'m just seeing one swipe going after another. but I ... didn\'t introduce any time symmetry, I only introduced the color symmetry"): under colours alone a stroke of the pencil is laid once, with its copies in the other colours at once, and nothing comes round', async () => {
  const err0 = errors.length, bad = [], said = [];
  const ipad = contextOf(pickDevices('ipad-chrome')[0]);
  // (the card is worked as he worked it: it writes a count of parts of the period beside the colours, and no offset in time)
  for (const [view, act] of [['k=x&print=jets&z=0.883', 1], ['k=*532&print=jets', 1], ['k=332&print=jets', 1], ['k=*632&print=jets', 1], ['k=333&print=jets', 1], ['k=*2223&print=jets', 1], ['k=x&print=jets&tc=t2.1', 0]]) {
    const { ctx, page: P } = await openBare(ipad, view);
    await P.waitForFunction(() => { const f = window.orbiflow.fluid(), j = window.orbiflow.jets(); return f && f.ready && j && j.on && !window.orbiflow.tc().info.wait; }, null, { timeout: 20000 }).catch(() => null);
    await rest(P);
    if (act) {
      await P.click('#print-tc'); await waitFrames(P, 4); await P.click('#tc-tab-color'); await waitFrames(P, 4);
      const key = await P.evaluate(() => { const b = [...document.querySelectorAll('#tc-pop [data-act="col"]')].find((b) => !b.disabled && b.dataset.val === '1'); return b ? `#tc-pop [data-act="col"][data-gen="${b.dataset.gen}"][data-val="1"]` : null; });
      if (key) await P.click(key);
      await P.waitForFunction(() => window.orbiflow.tc().index > 1, null, { timeout: 8000 }).catch(() => null);
      await P.click('#tc-close'); await waitFrames(P, 4);
    }
    await inkTo(P, 'draw');
    const say = () => P.evaluate(() => { const e = window.orbiflow.fluid().echoes; return { splats: window.orbiflow.painted().splats, laid: e.laid, going: e.going, waiting: e.waiting, rounds: e.rounds, clock: window.orbiflow.jets().clock, text: window.orbiflow.tc().text, kinds: window.orbiflow.tc().index }; });
    const b = await P.locator('#stage2').boundingBox(), x = b.x + 0.4 * b.width, y = b.y + 0.45 * b.height, s0 = await say();
    await P.mouse.move(x, y); await P.mouse.down();
    for (let i = 1; i <= 12; i++) { await P.mouse.move(x + i * 10, y + i * 4); await P.waitForTimeout(16); }
    await P.mouse.up(); await waitFrames(P, 4);
    const s1 = await say(), n = s1.splats - s0.splats;
    await P.evaluate((k) => window.orbiflow.jetsStep(k), 400); await waitFrames(P, 3);              // (more than a period of 6 s on)
    const s2 = await say(), line = `${view} ${s1.text}: ${n} by the hand, ${s1.laid - s0.laid} copies at once, ${s2.laid - s0.laid} after ${(s2.clock - s1.clock).toFixed(1)} s, going round ${s1.going}, returns ${s2.rounds}`;
    said.push(line);
    const once = s1.laid - s0.laid === (s1.kinds - 1) * n && s1.going === 0 && s1.waiting === 0 && s2.laid === s1.laid && s2.rounds === 0;
    if (!(n >= 8 && s1.kinds > 1 && s2.clock - s1.clock > 6 && (act ? once : s1.going === 2 * n && s2.rounds > 0))) bad.push(line);
    await ctx.close();
  }
  ok(bad.length === 0 && said.length === 7, 'with a colour step set by the card on ×, ∗532, 332, ∗632, 333 and ∗2223 the stroke and its copies in the other colours are laid at once, and more than a period later nothing has been laid again; with an offset in time on × it does come round', bad.length ? bad.join('; ') : `(${said.join('; ')})`);
  ok(errors.length === err0, 'no error on the page through it', errors.slice(err0, err0 + 3).join(' | '));
}, 8);

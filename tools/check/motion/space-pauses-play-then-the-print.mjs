import { contextOf, pick as pickDevices } from '../../lib/devices.mjs';
import { section, ok, waitFrames, openBare, state } from '../harness.mjs';

// Sat 12 Dec 2026, 16:25 and 17:24 (n-1212-162545). “If I'm rotating, space pauses it, and when
// it's already paused, space pauses the animations.” Test the two iPad views and every print that
// can play, including the ones reachable by an address. Read the print's own time across frames.
section('Space pauses Play, then the print', async () => {
  const read = (pg) => pg.evaluate(() => {
    const f = window.orbiflow, s = f.state(), addr = new URLSearchParams(s.address);
    const t = s.print === 'clocks' ? f.clocks().t : s.print === 'waves' ? f.waves().t : s.print === 'draw' ? f.draw().t
      : s.print === 'jets' ? f.jets()?.clock : s.print === 'fluid' ? f.fluid().stepCount : null;
    const key = document.getElementById('go2').getAttribute('aria-pressed');
    return {
      print: s.print, t, frozen: addr.get('paused') === '1', held: !!s.printPaused,
      playing: f.play()?.kind === 'go' && key === 'true' && addr.get('play') === '1',
      stopped: !f.play() && key === 'false' && !addr.has('play'),
    };
  });
  const watch = async (pg, frozen) => {
    await waitFrames(pg, 3);
    const a = await read(pg);
    await waitFrames(pg, 12);
    const b = await read(pg);
    return [a, b].every(s => s.stopped && s.frozen === frozen && s.held === frozen)
      && Number.isFinite(a.t) && Number.isFinite(b.t) && (a.t === b.t) === frozen;
  };
  const reopen = async (pg) => {
    const { print, t } = await read(pg);
    await pg.reload();
    await pg.waitForFunction(k => Number.isFinite(window.orbiflow?.[k]().t), print);
    const paused = await read(pg);
    await pg.keyboard.press('Space');
    ok(paused.frozen && paused.print === print && Math.abs(paused.t - t) < 1e-6 && await watch(pg, true),
      `${print === 'clocks' ? 'Clocks' : print === 'draw' ? 'Draw\'s wheels' : 'Ripples'} reopen at the held instant and another Space leaves them paused`, `(${t} → ${paused.t} s)`);
  };
  const go = (pg) => pg.waitForFunction(() => window.orbiflow.play()?.done > 0, null, { timeout: 10000 });
  const ipad = contextOf(pickDevices('ipad-chrome')[0]);
  { // Episode 13185, Clocks in the half-plane. A held key repeats before keyup.
    const { page, ctx } = await openBare(ipad, 'k=22222222222222222&p=f0-f1-c1.c1-f2-c2.f3-f4-c3.c2-c3-c4.f5-f6-c5.c5-f7-c6.f8-f9-c7.c7-f10-c8.c6-c8-c9.f11-f12-c10.c10-f13-c11.f14-f15-c12.c12-f16-c13.c11-c13-c14.c4-c9-c14&c=3.42749_0_0/5.32696_0_0/3.42749_0_0/7.15_0_0/3.42749_0_0/5.32696_0_0/3.42749_0_0/5.32696_0_0/7.63296_0_0/3.42749_0_0/5.32696_0_0/3.42749_0_0/5.32696_0_0/7.63296_0_0&chart=uhp&print=clocks&v=8_-2.8922207339_2.1541620864_-2.0140354082&eye=-0.443_0.316_1_0.468&play=1');
    await go(page);
    await page.keyboard.down('Space'); await page.keyboard.down('Space'); await page.keyboard.up('Space');
    ok(await watch(page, false), 'iPad, seventeen 2s in the half-plane, holding Space stops Play once and the Clocks still run');
    await page.keyboard.press('Space');
    ok(await watch(page, true), 'the next Space stops the Clocks');
    await reopen(page);
    await ctx.close();
  }
  { // Episode 13387, Ripples already at rest on the globe.
    const { page, ctx } = await openBare(ipad, 'k=532&print=waves&marks=0&v=0.8205174_-0.5676219_-0.0673223_0.0049221&eye=-0.536_-0.163_1_1.069');
    await page.waitForFunction(() => window.orbiflow.waves().t > 0);
    await page.keyboard.press('Space');
    ok(await watch(page, true), 'iPad, 532 at rest, Space stops the Ripples');
    await reopen(page);
    await page.tap('#go2'); await go(page);
    const a = await read(page);
    await waitFrames(page, 12);
    const b = await read(page);
    ok(a.playing && !a.frozen && a.t !== b.t, 'Play restarts both the turn and the Ripples');
    await page.tap('#go2');
    ok(await watch(page, false), 'the Pause button stops just the turn');
    await ctx.close();
  }
  { // Draw's wheels and balls run as the Clocks do (since Sun 13 Dec 2026): Space holds them, and the address opens them where they were held.
    const { page, ctx } = await openBare(ipad, 'k=*632&print=draw');
    await page.waitForFunction(() => window.orbiflow.draw().t > 0);
    await page.keyboard.press('Space');
    ok(await watch(page, true), 'iPad, ∗632 at rest under Draw, Space stops its wheels and its balls');
    await reopen(page);
    // What the page says of the frame on the screen outlives a frame nobody sees. 300 ms into a rest the chip's part
    // is made ready behind the picture (draw-view.js, warmAtRest), by laying the frame once onto a sheet of its own:
    // until Mon 14 Dec 2026 that began a new record, so of a held drawing the page then said that nothing was drawn
    // and that it had no time, and this section's own reads met that by chance (the whole run of that morning, on
    // the laptop's loop below). So: wait for the warm-up itself, and read after it.
    const before = await page.evaluate(() => { const d = window.orbiflow.draw(); return { t: d.t, drawn: d.drawn, prims: d.prims }; });
    const warmed = await page.waitForFunction(() => window.orbiflow.draw().mesh.warmed, null, { timeout: 8000 }).then(() => true, () => false);
    await waitFrames(page, 3);
    const after = await page.evaluate(() => { const d = window.orbiflow.draw(); return { t: d.t, drawn: d.drawn, prims: d.prims }; });
    ok(warmed && Number.isFinite(after.t) && after.t === before.t && after.drawn > 0 && after.drawn === before.drawn && after.prims === before.prims,
      'what the page says of the held drawing is still so once the chip has been made ready behind it',
      `(${warmed ? 'made ready' : 'the chip was never made ready'}; time ${before.t} → ${after.t} s, copies drawn ${before.drawn} → ${after.drawn}, pieces ${before.prims} → ${after.prims})`);
    await ctx.close();
  }
  const laptop = contextOf(pickDevices('laptop')[0]);
  {
    const { page, ctx } = await openBare(laptop, 'k=2345&print=chain');
    for (const print of (await state(page)).prints) {
      await page.evaluate((p) => window.orbiflow.setPrint(p), print);
      await page.click('#go2'); await go(page);
      const started = await read(page);
      await page.keyboard.press('Space');
      const first = await read(page);
      const animated = started.t !== null;
      const stillRunning = !animated || await watch(page, false);
      await page.keyboard.press('Space');
      const second = await read(page);
      ok(started.print === print && started.playing && !started.frozen && first.stopped && !first.frozen
        && stillRunning && second.stopped && (animated ? await watch(page, true) : !second.frozen),
        `laptop, ${print}, Space with Play focused stops rotation and a second press ${animated ? 'freezes the print' : 'keeps it still'}`,
        `(Play ${first.playing} then ${second.playing}, paused ${first.frozen} then ${second.frozen})`);
      if (second.playing) await page.click('#go2');
    }
    await ctx.close();
  }
  {
    const { page, ctx } = await openBare(laptop, 'k=2222&print=jets&play=1');
    await go(page);
    await page.keyboard.press('Control+Space');
    const modified = await read(page);
    await page.focus('#print-pick'); await page.keyboard.press('Space');
    const menu = await page.isVisible('#print-menu');
    await page.keyboard.press('Escape');
    await page.focus('#custom-in'); await page.keyboard.press('Space');
    ok(modified.playing && menu && (await page.inputValue('#custom-in')).includes(' ') && (await read(page)).playing,
      'on the plane a modified Space, the print menu and the edit field leave Play alone');
    await ctx.close();
  }
}, 14);

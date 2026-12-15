import { contextOf, pick as pickDevices } from '../../lib/devices.mjs';
import { section, errors, ok, waitFrames, openBare, rest } from '../harness.mjs';
import { still } from '../helpers/still.mjs';
import { stillsApart } from '../helpers/stills-apart.mjs';

section('his note of Sat 12 Dec 2026, 21:35, in the cut view of × ("the scroll bar doesn\'t work ... it only lets me select the first or the last one ... I can\'t scroll using my pencil"): the rail of Zip it up goes anywhere on the way of a zip, under a pencil, a finger and the keyboard, and the address keeps the place', async () => {
  const err0 = errors.length, ipad = contextOf(pickDevices('ipad-chrome')[0]);
  const zs = (pg) => pg.evaluate(() => { const z = window.orbiflow.zip.state(); return { pos: z.pos, part: z.part, held: z.held, busy: z.busy, steps: z.steps, value: Number(document.getElementById('zip-range').value), address: window.orbiflow.state().address }; });
  const ready = (pg) => pg.waitForFunction(() => { const z = window.orbiflow.zip.state(); return z.open && z.drawn && !z.busy; }, null, { timeout: 60000 }).catch(() => null);
  const lands = (pg) => pg.waitForFunction(() => !window.orbiflow.zip.state().busy, null, { timeout: 30000 }).catch(() => null);
  const railOf = (pg) => pg.evaluate(() => { const r = document.getElementById('zip-scrub').getBoundingClientRect(), t = parseFloat(getComputedStyle(document.getElementById('zip-scrub')).getPropertyValue('--thumb')) || 22; return { l: r.left + t / 2, w: r.width - t, y: r.top + r.height / 2 }; });
  /** A pencil, as Chrome's own events. */
  const penOf = async (ctx, pg) => { const c = await ctx.newCDPSession(pg), send = (type, x, y, buttons) => c.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons, clickCount: 1, pointerType: 'pen', force: 0.5 }); return { down: (x, y) => send('mousePressed', x, y, 1), move: (x, y) => send('mouseMoved', x, y, 1), up: (x, y) => send('mouseReleased', x, y, 0) }; };
  const bad = [], said = [];
  // (×: one step, the case he met, whose rail had two places; o33 and 2*: pieces and zips; o2: many steps)
  for (const [view, stops] of [['k=x&chart=projdisc&print=clocks&marks=0&tc=c2.1&tab=surface&zip=0', [0.2, 0.5, 0.8, 0.35]], ['k=o33&tab=surface&zip=0', [0.11, 0.37, 0.62, 0.9, 0.45]], ['k=2*&tab=surface&zip=0', [0.3, 0.7]], ['k=o2&tab=surface&zip=0', [0.21, 0.55, 0.81]]]) {
    const { ctx, page: P } = await openBare(ipad, view);
    await ready(P); await rest(P);
    const r = await railOf(P), pen = await penOf(ctx, P), z0 = await zs(P), places = [], far = [];
    await still(P, 's0', '#stage3');
    await pen.down(r.l + 2, r.y);
    let at = 0, k = 0;
    for (const f of stops) {
      for (let i = 1; i <= 6; i++) { await pen.move(r.l + r.w * (at + ((f - at) * i) / 6), r.y); await waitFrames(P, 1); }
      at = f; await waitFrames(P, 10);
      const z = await zs(P); await still(P, 's' + (++k), '#stage3');
      places.push(z.pos); far.push(await stillsApart(P, 's' + (k - 1), 's' + k));
    }
    const held = await zs(P);
    await pen.up(r.l + r.w * at, r.y); await waitFrames(P, 4); await P.waitForTimeout(400);
    const let0 = await zs(P);
    // (opened again at its address: the same place, and the same picture)
    await still(P, 'left', '#stage3');
    const want = let0.address;
    await P.goto(P.url().split('#')[0] + '#' + want.replace(/^#/, '')); await P.reload(); await ready(P); await rest(P); await waitFrames(P, 6);
    const again = await zs(P);
    const n = z0.steps, line = `${/k=([^&]*)/.exec(view)[1]} of ${n}: ${places.map((v) => v.toFixed(2)).join(', ')}`;
    said.push(line);
    // (a whole step is held for five px either way, so a place may be that far from where the thumb is)
    const near = places.every((v, i) => Math.abs(v - stops[i] * n) <= (12 / r.w) * n + 0.02 && Math.abs(v - Math.round(v)) > 0.005);
    if (!(z0.pos === 0 && near && far.every((d) => d > 0.0008) && held.held && !let0.held && let0.pos === held.pos && Math.abs(again.pos - let0.pos) < 0.002)) bad.push(`${line} for ${stops.map((f) => (f * n).toFixed(2)).join(', ')}; the picture changed by ${far.map((d) => (100 * d).toFixed(2)).join(', ')} in a hundred; held ${held.held}, let go at ${let0.pos}, opened again at ${again.pos}`);
    await ctx.close();
  }
  ok(bad.length === 0 && said.length === 4, 'under the pencil the rail of Zip it up stops where the pencil does, between two steps as well as on one, with the picture on its way there; let go it stays, and its address opens at the same place: × (one step), o33, 2∗ and o2', bad.length ? bad.join('; ') : `(${said.join('; ')})`);

  // ---- a step that plays is taken over by the hand where it is, and the keys go on from there
  {
    const { ctx, page: P } = await openBare(ipad, 'k=x&print=clocks&marks=0&tab=surface&zip=0');
    await ready(P); await rest(P);
    const r = await railOf(P), pen = await penOf(ctx, P);
    await P.click('#zip-next');
    await P.waitForFunction(() => { const z = window.orbiflow.zip.state(); return z.busy && z.part > 0.25; }, null, { timeout: 15000 }).catch(() => null);
    const thumb = await P.evaluate(() => Number(document.getElementById('zip-range').value));
    await pen.down(r.l + r.w * thumb, r.y); await waitFrames(P, 3);
    const a = await zs(P); await P.waitForTimeout(500);
    const b = await zs(P);
    await pen.up(r.l + r.w * thumb, r.y); await waitFrames(P, 2);
    await P.click('#zip-next'); await lands(P); await waitFrames(P, 2);
    const c = await zs(P);
    await P.keyboard.press('ArrowLeft'); await P.waitForFunction(() => { const z = window.orbiflow.zip.state(); return z.busy && z.pos < 0.8; }, null, { timeout: 15000 }).catch(() => null);
    await P.click('#zip-next'); await lands(P); await waitFrames(P, 2);
    const d = await zs(P);
    ok(a.held && !a.busy && a.pos > 0.2 && a.pos < 1 && Math.abs(b.pos - a.pos) < 0.03 && c.pos === 1 && d.pos === 1, 'the pencil put on the thumb while a zip plays stops it there; Zip goes on from there to the end; and a keyboard\'s left arrow, and then Zip again on the way, turns round where it is (the strip has no key back since his note of Mon 14 Dec 2026, 15:12)', `(caught at ${a.pos.toFixed(2)}, half a second on ${b.pos.toFixed(2)}; then ${c.pos}; turned round: ${d.pos})`);
    // (the keyboard: the rail's own arrows go a whole step, Home and End to the ends)
    await P.focus('#zip-range'); await P.keyboard.press('Home'); await lands(P); await waitFrames(P, 2);
    const h = await zs(P);
    await P.keyboard.press('ArrowRight'); await lands(P); await waitFrames(P, 2);
    const e = await zs(P);
    ok(h.pos === 0 && e.pos === 1, 'from the keyboard Home is the start, and an arrow goes a whole step', `(${h.pos}, then ${e.pos})`);
    await ctx.close();
  }
  ok(errors.length === err0, 'no error on the page through it', errors.slice(err0, err0 + 3).join(' | '));
}, 10);

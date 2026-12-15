import { contextOf, pick as pickDevices } from '../../lib/devices.mjs';
import { section, errors, ok, waitFrames, openBare } from '../harness.mjs';

section('his note of Fri 11 Dec 2026, 20:49 ("it leaves the mirror line hanging forever. I think it\'s a nice behavior for hover, but for clicking on the phone, it should maybe disappear after a bit"), the rest of its class: a pencil\'s tap goes as a finger\'s does, and a mouse that leaves the card at once after a click takes the generator with it', async () => {
  const err0 = errors.length;
  const ipad = contextOf(pickDevices('ipad-chrome')[0]), laptop = contextOf(pickDevices('laptop')[0]);
  const on = (pg) => pg.evaluate(() => !!window.orbiflow.tc().over.on);
  /** Whether the generator is drawn at each frame for `ms`: [ms since the watch began, drawn]. */
  const watch = (pg, ms) => pg.evaluate(async (ms) => {
    const out = [], t0 = performance.now();
    while (performance.now() - t0 < ms) { await new Promise((r) => requestAnimationFrame(r)); out.push([performance.now() - t0, !!window.orbiflow.tc().over.on]); }
    return out;
  }, ms);
  const goneAt = (w) => { const s = w.find((x) => !x[1]); return s ? s[0] : null; };
  const sec = (x) => (x === null ? 'never' : (x / 1000).toFixed(2) + ' s');
  const openCard = async (pg, finger) => {
    if (finger) await pg.tap('#print-tc'); else await pg.click('#print-tc');
    await pg.waitForFunction(() => window.orbiflow.tc().card.open, null, { timeout: 6000 }).catch(() => null);
    if (finger) await pg.tap('#tc-tab-time'); else await pg.click('#tc-tab-time');
    await waitFrames(pg, 8);
  };

  // ---- the iPad's pencil: a tap on the mirror's half period, the pencil kept over the card
  {
    const { ctx, page: I } = await openBare(ipad, 'k=4*2&print=clocks&marks=0');
    await I.waitForFunction(() => window.orbiflow.state().print === 'clocks', null, { timeout: 8000 }).catch(() => null);
    await openCard(I, true);
    const cdp = await ctx.newCDPSession(I);
    const at = await I.evaluate(() => { const b = document.querySelector('[data-act="time"][data-gen="0"][data-val="1"]').getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; });
    const pen = (type, x, y, more = {}) => cdp.send('Input.dispatchMouseEvent', { type, x, y, pointerType: 'pen', button: 'none', buttons: 0, ...more });
    await pen('mouseMoved', at[0], at[1]); await waitFrames(I, 4);
    await pen('mousePressed', at[0], at[1], { button: 'left', buttons: 1, clickCount: 1 });
    await pen('mouseReleased', at[0], at[1], { button: 'left', buttons: 0, clickCount: 1 });
    await waitFrames(I, 4);
    const drawn = await on(I), text = await I.evaluate(() => window.orbiflow.tc().text);
    const w = await watch(I, 4800);
    await pen('mouseMoved', 6, 6); await waitFrames(I, 8);
    const after = await on(I);
    ok(drawn && text === 't2.1.0' && goneAt(w) !== null && goneAt(w) < 4000 && !w.slice(w.findIndex((x) => !x[1])).some((x) => x[1]) && !after,
      'on the iPad a pencil\'s tap on the mirror\'s half period draws the mirror, and the line goes by itself as a finger\'s does, the pencil still over the card; nothing is drawn when the pencil goes',
      `(after the tap: drawn ${drawn}, ${text}; gone at ${sec(goneAt(w))} with the pencil there; the pencil away: drawn ${after})`);
    await cdp.detach().catch(() => null);
    await ctx.close();
  }

  // ---- a mouse: a click on the name of the generator that is pinned puts it away, the pointer leaving the card at once;
  // and a click on an offset, the pointer leaving at once
  {
    const { ctx, page: L } = await openBare(laptop, 'k=4*2&print=clocks&marks=0');
    await L.waitForFunction(() => window.orbiflow.state().print === 'clocks', null, { timeout: 8000 }).catch(() => null);
    await openCard(L, false);
    await L.click('.tc-gen[data-gen="1"] .tc-name'); await L.mouse.move(6, 6); await waitFrames(L, 6);
    const pinned = await on(L);
    await L.click('.tc-gen[data-gen="1"] .tc-name'); await L.mouse.move(6, 6); await waitFrames(L, 6);
    const a1 = await on(L); await L.waitForTimeout(800); const a2 = await on(L);
    await L.hover('.tc-gen[data-gen="0"] .tc-name'); await waitFrames(L, 4);
    const over = await on(L);
    await L.click('[data-act="time"][data-gen="0"][data-val="1"]'); await L.mouse.move(6, 6); await waitFrames(L, 6);
    const b1 = await on(L); await L.waitForTimeout(800); const b2 = await on(L);
    ok(pinned && !a1 && !a2 && over && !b1 && !b2,
      'under a mouse a click on a pinned generator\'s name puts it away though the pointer leaves the card at once, and so does the pointer leaving at once after a click on an offset (the card is written anew at a click, under the pointer)',
      `(pinned by a click: drawn ${pinned}; clicked again and away: drawn ${a1}, and ${a2} a moment later; over a row: ${over}; a click on its offset and away: ${b1}, then ${b2})`);
    await ctx.close();
  }
  ok(errors.length === err0, 'no error was logged', errors.slice(err0, err0 + 3).join(' | '));
}, 3);

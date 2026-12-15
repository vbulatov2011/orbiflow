import { contextOf, pick as pickDevices } from '../../lib/devices.mjs';
import { section, errors, ok, waitFrames, openBare, rest } from '../harness.mjs';

// ---- Draw under a pencil (his note of Sat 12 Dec 2026, 19:51: "It should be like a drawing app … It should support
// both, iPad, the, phone, and the MacBook") ----
// On the iPad the hand that holds the pencil lies on the glass, and the pencil reports its place several times
// between two frames. The list here is the pointers a drawing can meet: a pencil, a finger, a mouse; one alone, a
// second while the first is down, a second just after the first has lifted; and the tools of the bar that make a
// mark or take one: the pen, the eraser, the wheel, the cannon, the pulse. The pointers are made up (a headless
// Chrome has no pencil): the page takes them as it takes a real one's, less the capture. tools/draw-sweep.mjs
// --hand=pen does it with a pointer the browser itself makes, in every chart.
section('Draw under a pencil: the hand that holds it makes no mark, one pointer makes one mark, and every place the pencil reports is a place of the line', async () => {
  const err0 = errors.length;
  const [ipad] = pickDevices('ipad-chrome');
  const { ctx, page: P } = await openBare(contextOf(ipad), 'k=*632&print=draw&marks=0');
  await P.waitForFunction(() => { const d = window.orbiflow.draw(); return d.on && d.drawn > 0; }, null, { timeout: 15000 });
  await rest(P);
  // (the middle of the picture, and a made-up pointer on what lies under it there)
  const mid = await P.evaluate(() => { const r = document.getElementById('c2').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2, Math.min(r.width, r.height)]; });
  const fresh = () => P.evaluate(() => { window.orbiflow.drawDo('clear'); window.orbiflow.drawDo('tool', 'pen'); window.orbiflow.drawDo('set', { sizePx: 6 }); });
  const send = (list) => P.evaluate(([list, cx, cy]) => {
    const held = (window.__pencilHeld = window.__pencilHeld || new Map());
    const one = (type, id, kind, x, y, press) => new PointerEvent(type, {
      bubbles: true, cancelable: true, composed: true, clientX: cx + x, clientY: cy + y, pointerId: id, pointerType: kind,
      isPrimary: true, button: 0, buttons: type === 'pointerup' ? 0 : 1, pressure: type === 'pointerup' ? 0 : press,
    });
    for (const [type, id, kind, x, y, more] of list) {
      const press = kind === 'pen' ? 0.4 : 0.5;
      let ev;
      if (type === 'pointermove' && more && more.length) {
        // (the places between two frames: the event's own place is the last of them)
        const all = more.map(([mx, my]) => one('pointermove', id, kind, mx, my, press));
        ev = new PointerEvent('pointermove', {
          bubbles: true, cancelable: true, composed: true, clientX: cx + x, clientY: cy + y, pointerId: id, pointerType: kind,
          isPrimary: true, button: 0, buttons: 1, pressure: press, coalescedEvents: all,
        });
      } else ev = one(type, id, kind, x, y, press);
      const el = type === 'pointerdown' ? (document.elementFromPoint(cx + x, cy + y) || document.body) : (held.get(id) || document.body);
      if (type === 'pointerdown') held.set(id, el);
      el.dispatchEvent(ev);
      if (type === 'pointerup' || type === 'pointercancel') held.delete(id);
    }
  }, [list, mid[0], mid[1]]);
  const strokes = async () => { await waitFrames(P, 2); return P.evaluate(() => window.orbiflow.drawDo('items').filter((x) => x.type === 'stroke').map((s) => ({ n: s.raw.length / 3 }))); };
  // (a straight way of `n` steps from a to b)
  const way = (id, kind, a, b, n = 6) => Array.from({ length: n }, (_, i) => ['pointermove', id, kind, a[0] + (b[0] - a[0]) * (i + 1) / n, a[1] + (b[1] - a[1]) * (i + 1) / n]);
  const u = Math.round(mid[2] * 0.06);                 // a length on the picture, some 50 px
  // (in that length) places for the eraser to rub and take nothing: the check takes the first that has no copy of its line
  const ERASER_RESTS = [[-3, -2], [-3.4, -0.7], [-1.2, -3.3], [-4.1, -2.6], [-0.6, -1.9], [-2.2, -4.2], [1.3, -3.6], [-4.6, 1.1]];

  // 1. every place the pencil reports: a zigzag whose corners come between two frames, in one event
  await fresh();
  const zig = [[u, -u], [2 * u, u], [3 * u, -u], [4 * u, u], [5 * u, -u], [6 * u, u]];
  await send([['pointerdown', 31, 'pen', 0, u], ['pointermove', 31, 'pen', 6 * u, u, zig], ['pointerup', 31, 'pen', 6 * u, u]]);
  const s1 = await strokes();
  // (the same hand without the places between: a straight line from its first place to its last)
  await fresh();
  await send([['pointerdown', 32, 'pen', 0, u], ['pointermove', 32, 'pen', 6 * u, u], ['pointerup', 32, 'pen', 6 * u, u]]);
  const s1b = await strokes();
  ok(s1.length === 1 && s1[0].n >= 7 && s1b.length === 1 && s1b[0].n === 2,
    'the places a pencil reports between two frames are places of its line: a zigzag of six corners in one event is a line of seven points, where the event\'s own place alone gives two',
    `(with the places between: ${s1.map((s) => s.n).join(', ') || 'no line'} points; without: ${s1b.map((s) => s.n).join(', ') || 'no line'})`);

  // 2. the hand that holds the pencil: a finger that comes down while the pencil draws, moves and lifts, makes nothing
  await fresh();
  await send([['pointerdown', 41, 'pen', -3 * u, -2 * u], ...way(41, 'pen', [-3 * u, -2 * u], [0, -2 * u], 4),
    ['pointerdown', 42, 'touch', 2 * u, 3 * u], ...way(42, 'touch', [2 * u, 3 * u], [4 * u, 4 * u], 5), ['pointerup', 42, 'touch', 4 * u, 4 * u],
    ...way(41, 'pen', [0, -2 * u], [3 * u, -2 * u], 4), ['pointerup', 41, 'pen', 3 * u, -2 * u]]);
  const s2 = await strokes();
  const view2 = await P.evaluate(() => window.orbiflow.state().view);
  // 3. the same hand a moment after the pencil has lifted makes nothing either; half a second later a finger draws
  await send([['pointerdown', 43, 'touch', 2 * u, 3 * u], ...way(43, 'touch', [2 * u, 3 * u], [4 * u, 4 * u], 5), ['pointerup', 43, 'touch', 4 * u, 4 * u]]);
  const s3 = await strokes();
  await P.waitForTimeout(520);
  await send([['pointerdown', 44, 'touch', -2 * u, 3 * u], ...way(44, 'touch', [-2 * u, 3 * u], [-4 * u, 4 * u], 5), ['pointerup', 44, 'touch', -4 * u, 4 * u]]);
  const s3b = await strokes();
  const view3 = await P.evaluate(() => window.orbiflow.state().view);
  ok(s2.length === 1 && s3.length === 1 && s3b.length === 2 && JSON.stringify(view2) === JSON.stringify(view3),
    'a finger that comes down while the pencil draws makes no mark and does not move the picture, nor does one that lands just after the pencil has lifted; half a second later a finger draws',
    `(lines after the pencil with the hand on the glass: ${s2.length}; after the hand just behind it: ${s3.length}; after a finger half a second on: ${s3b.length})`);

  // 4. a finger that was drawing when the pencil came down is the hand that holds it: its line goes, the pencil's stays
  await fresh();
  await P.waitForTimeout(520);
  await send([['pointerdown', 51, 'touch', 2 * u, 3 * u], ...way(51, 'touch', [2 * u, 3 * u], [5 * u, 4 * u], 8),
    ['pointerdown', 52, 'pen', -3 * u, -2 * u], ...way(52, 'pen', [-3 * u, -2 * u], [3 * u, -2 * u], 6),
    ...way(51, 'touch', [5 * u, 4 * u], [6 * u, 5 * u], 3), ['pointerup', 51, 'touch', 6 * u, 5 * u], ['pointerup', 52, 'pen', 3 * u, -2 * u]]);
  const s4 = await strokes();
  ok(s4.length === 1, 'a finger that was drawing when the pencil came down is the hand that holds the pencil: its line goes and the pencil\'s is the one line kept', `(${s4.length} lines)`);

  // 5. one pointer, one mark: a second mouse-like pointer that comes down during a line neither ends it nor begins one
  await fresh();
  await send([['pointerdown', 61, 'mouse', -3 * u, 0], ...way(61, 'mouse', [-3 * u, 0], [0, 0], 4),
    ['pointerdown', 62, 'pen', 0, 3 * u], ['pointerup', 62, 'pen', 0, 3 * u],
    ...way(61, 'mouse', [0, 0], [3 * u, 0], 4), ['pointerup', 61, 'mouse', 3 * u, 0]]);
  const s5 = await strokes();
  ok(s5.length === 1 && s5[0].n === 2, 'one pointer makes one mark: a pointer that comes down while a line is drawn neither ends that line nor begins one', `(${s5.map((s) => s.n + ' points').join(', ') || 'no line'})`);

  // 6. the rule is the hand's and not the pen's: the same of every tool of the bar that makes a mark or takes one
  const count = async () => { await waitFrames(P, 2); return P.evaluate(() => { const n = { stroke: 0, wheel: 0, cannon: 0, pulse: 0 }; for (const x of window.orbiflow.drawDo('items')) n[x.type] = (n[x.type] || 0) + 1; return n; }); };
  // (the hand: it comes down, drags farther than a tap and lifts)
  const palm = (id) => [['pointerdown', id, 'touch', 2 * u, 3 * u], ...way(id, 'touch', [2 * u, 3 * u], [4 * u, 4 * u], 5), ['pointerup', id, 'touch', 4 * u, 4 * u]];
  const wrong = [];
  for (const tool of ['wheel', 'cannon', 'pulse']) {
    await fresh();
    await P.evaluate((t) => window.orbiflow.drawDo('tool', t), tool);
    await P.waitForTimeout(520);
    // (the pencil stands one while the hand comes down, drags and lifts; then the hand again, just behind the pencil)
    await send([['pointerdown', 71, 'pen', -3 * u, -2 * u], ...way(71, 'pen', [-3 * u, -2 * u], [-u, -2 * u], 4), ...palm(72), ['pointerup', 71, 'pen', -u, -2 * u], ...palm(73)]);
    const a = (await count())[tool];
    // (a finger that was standing one when the pencil came down: the pencil's is stood, the finger's is not)
    await P.waitForTimeout(520);
    await send([['pointerdown', 74, 'touch', 2 * u, 3 * u], ...way(74, 'touch', [2 * u, 3 * u], [4 * u, 4 * u], 5),
      ['pointerdown', 75, 'pen', 3 * u, -3 * u], ...way(75, 'pen', [3 * u, -3 * u], [5 * u, -3 * u], 4),
      ['pointerup', 74, 'touch', 4 * u, 4 * u], ['pointerup', 75, 'pen', 5 * u, -3 * u]]);
    const b = (await count())[tool];
    // (and half a second after the pencil a finger stands one)
    await P.waitForTimeout(520);
    await send(palm(76));
    const c = (await count())[tool];
    if (!(a === 1 && b === 2 && c === 3)) wrong.push(`${tool}: ${a}, ${b}, ${c} where 1, 2, 3`);
  }
  // (the eraser: a short line; the pencil rubs where no copy of the line is, and the hand rubs across the line
  // meanwhile and just after; then a finger rubs it out, the pencil comes down, and it is back)
  await fresh();
  await P.waitForTimeout(520);
  await send([['pointerdown', 81, 'mouse', 2.5 * u, 3 * u], ...way(81, 'mouse', [2.5 * u, 3 * u], [3.5 * u, 3 * u], 3), ['pointerup', 81, 'mouse', 3.5 * u, 3 * u]]);
  const drawn = (await count()).stroke;
  await P.evaluate(() => window.orbiflow.drawDo('tool', 'eraser'));
  const rub = (id, kind) => [['pointerdown', id, kind, 3 * u, 2 * u], ...way(id, kind, [3 * u, 2 * u], [3 * u, 4 * u], 6), ['pointerup', id, kind, 3 * u, 4 * u]];
  // (the pattern lays copies of the line all over the picture: the first of these places with none under it)
  let Q = null;
  for (const q of ERASER_RESTS) {
    await send([['pointerdown', 82, 'mouse', q[0] * u, q[1] * u], ['pointerup', 82, 'mouse', q[0] * u, q[1] * u]]);
    if ((await count()).stroke === drawn) { Q = [q[0] * u, q[1] * u]; break; }
    await P.evaluate(() => window.orbiflow.drawDo('undo'));
  }
  const e0 = Q ? (await count()).stroke : -1;
  if (!Q) Q = [0, 0];
  await send([['pointerdown', 83, 'pen', Q[0], Q[1]], ...rub(84, 'touch'), ['pointerup', 83, 'pen', Q[0], Q[1]], ...rub(85, 'touch')]);
  const e1 = (await count()).stroke;
  await P.waitForTimeout(520);
  await send([['pointerdown', 86, 'touch', 3 * u, 2 * u], ...way(86, 'touch', [3 * u, 2 * u], [3 * u, 4 * u], 6)]);
  const e2 = (await count()).stroke;
  await send([['pointerdown', 87, 'pen', Q[0], Q[1]]]);
  const e3 = (await count()).stroke;
  await send([['pointerup', 86, 'touch', 3 * u, 4 * u], ['pointerup', 87, 'pen', Q[0], Q[1]]]);
  await P.waitForTimeout(520);
  await send(rub(88, 'touch'));
  const e4 = (await count()).stroke;
  if (!(drawn === 1 && e0 === 1 && e1 === 1 && e2 === 0 && e3 === 1 && e4 === 0)) wrong.push(`eraser: ${drawn} line drawn; ${e0 < 0 ? 'every place tried lies on a copy of it' : `${e0}, ${e1}, ${e2}, ${e3}, ${e4} lines where 1, 1, 0, 1, 0`}`);
  ok(!wrong.length,
    'and so of every tool of the bar: under the wheel, the cannon and the pulse the hand that holds the pencil stands nothing, a finger that was standing one when the pencil came down stands none, and half a second after the pencil a finger stands one; under the eraser that hand takes nothing, what a finger had taken when the pencil came down is back, and half a second after the pencil a finger takes it',
    wrong.join('; '));

  // 7. a press whose release never comes does not hold the hand for good. The release of a press goes to another
  // window when that window takes the pointer (another app brought to the front, a dialog of the system's); until
  // Mon 14 Dec 2026 the mark it had begun then stood open, and no pointer could make another.
  await fresh();
  await P.waitForTimeout(520);
  // (a mouse: down and along, and no release; the window is left: the line stays as far as it was drawn. Then a line as usual)
  await send([['pointerdown', 91, 'mouse', -3 * u, -3 * u], ...way(91, 'mouse', [-3 * u, -3 * u], [0, -3 * u], 4)]);
  await P.evaluate(() => window.dispatchEvent(new Event('blur')));
  const l1 = await strokes();
  await send([['pointerdown', 92, 'mouse', -3 * u, 0], ...way(92, 'mouse', [-3 * u, 0], [0, 0], 4), ['pointerup', 92, 'mouse', 0, 0]]);
  const l2 = await strokes();
  // (a pencil whose release was lost with no word of the window: its next press ends that line and begins one)
  await send([['pointerdown', 93, 'pen', -3 * u, 2 * u], ...way(93, 'pen', [-3 * u, 2 * u], [0, 2 * u], 4)]);
  await send([['pointerdown', 94, 'pen', -3 * u, 4 * u], ...way(94, 'pen', [-3 * u, 4 * u], [0, 4 * u], 4), ['pointerup', 94, 'pen', 0, 4 * u]]);
  const l3 = await strokes();
  // (and a pencil that never lifted does not refuse the hand for good: the window left and come back to, a finger draws)
  await send([['pointerdown', 95, 'pen', 2 * u, -3 * u], ...way(95, 'pen', [2 * u, -3 * u], [4 * u, -3 * u], 4)]);
  await P.evaluate(() => window.dispatchEvent(new Event('blur')));
  const l4 = await strokes();
  await P.waitForTimeout(520);
  await send([['pointerdown', 96, 'touch', 2 * u, 3 * u], ...way(96, 'touch', [2 * u, 3 * u], [4 * u, 4 * u], 5), ['pointerup', 96, 'touch', 4 * u, 4 * u]]);
  const l5 = await strokes();
  // (the same of a thing half stood: it is not stood, and the next press stands one)
  await fresh();
  await P.evaluate(() => window.orbiflow.drawDo('tool', 'wheel'));
  await P.waitForTimeout(520);
  await send([['pointerdown', 97, 'mouse', -3 * u, -3 * u], ...way(97, 'mouse', [-3 * u, -3 * u], [-u, -3 * u], 4)]);
  await P.evaluate(() => window.dispatchEvent(new Event('blur')));
  const w1 = (await count()).wheel;
  await send([['pointerdown', 98, 'mouse', 2 * u, 2 * u], ...way(98, 'mouse', [2 * u, 2 * u], [4 * u, 2 * u], 4), ['pointerup', 98, 'mouse', 4 * u, 2 * u]]);
  const w2 = (await count()).wheel;
  ok(l1.length === 1 && l2.length === 2 && l3.length === 4 && l4.length === 5 && l5.length === 6 && w1 === 0 && w2 === 1,
    'a press whose release never comes does not hold the hand: when the window is left the line stays as far as it was drawn and a thing half stood is not stood, the next press of a mouse or a pencil makes its mark, and a finger draws again',
    `(lines: ${l1.length} after the window was left in the middle of one, ${l2.length} after the next press; ${l3.length} after a pencil whose release was lost pressed again; ${l4.length} and ${l5.length} after the window was left under a pencil and a finger drew; wheels: ${w1}, then ${w2}; where 1, 2; 4; 5 and 6; 0, then 1)`);

  ok(errors.length === err0, 'and nothing is logged', errors.slice(err0, err0 + 3).join(' | '));
  await ctx.close();
}, 13);

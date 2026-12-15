import { section, ok, open, rest, settled } from '../harness.mjs';
import { pick, contextOf } from '../../lib/devices.mjs';
import { turnBy } from '../helpers/turn-by.mjs';

// His note of Mon 14 Dec 2026, 15:24 (n-1214-152434):
// "Pen and finger keep the point under them, as the mouse does (the disc; every view)"
// Quote: "the mouse always points at the same point … the pen doesn't always match"
section('his note of Mon 14 Dec 2026, 15:24 (n-1214-152434): pen and finger keep the grabbed point under them as the mouse does across Disc, Klein, UHP, Sphere, Plane, and Surface', async () => {
  const ipad = contextOf(pick('ipad-chrome')[0], { colorScheme: 'dark' });

  /**
   * Perform a 20-step drag on `#c2` with `pointerType` ('mouse' | 'pen' | 'touch'), hold 300 ms to settle,
   * and measure how many CSS px the originally grabbed pattern point slipped from the final pointer position.
   */
  const measureSlip = async (pg, pointerType, startRel, endRel) => {
    const geom = await pg.evaluate(() => {
      const r = document.getElementById('c2').getBoundingClientRect();
      const pv = window.orbiflow.paintView();
      return { left: r.left, top: r.top, cx: r.left + r.width / 2, cy: r.top + r.height / 2, R: Math.min(r.width, r.height) * 0.45, pv };
    });
    const x0 = geom.cx + startRel[0] * geom.R, y0 = geom.cy + startRel[1] * geom.R;
    const x1 = geom.cx + endRel[0] * geom.R, y1 = geom.cy + endRel[1] * geom.R;
    const lx0 = x0 - geom.left, ly0 = y0 - geom.top;
    const lx1 = x1 - geom.left, ly1 = y1 - geom.top;

    // Record the grabbed point in pattern/model coordinates before the drag
    const before = await pg.evaluate(([lx, ly]) => {
      const st = window.orbiflow.state(), kind = st.kind;
      const at = window.orbiflow.disc.toPoint(lx, ly);
      const pose = kind === 'H' ? window.orbiflow.gone() : window.orbiflow.model().st.view.slice(0, 9);
      return { kind, p0: at ? at.p.slice() : null, pose };
    }, [lx0, ly0]);

    const cdp = await pg.context().newCDPSession(pg);
    const steps = 20;
    if (pointerType === 'touch') {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x0, y: y0, id: 1 }] });
      for (let i = 1; i <= steps; i++) {
        const u = i / steps;
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x0 + (x1 - x0) * u, y: y0 + (y1 - y0) * u, id: 1 }] });
        await pg.waitForTimeout(16);
      }
      await pg.waitForTimeout(300);
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    } else if (pointerType === 'pen') {
      await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: x0, y: y0, button: 'left', buttons: 1, clickCount: 1, pointerType: 'pen' });
      for (let i = 1; i <= steps; i++) {
        const u = i / steps;
        await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: x0 + (x1 - x0) * u, y: y0 + (y1 - y0) * u, button: 'left', buttons: 1, pointerType: 'pen' });
        await pg.waitForTimeout(16);
      }
      await pg.waitForTimeout(300);
      await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: x1, y: y1, button: 'left', buttons: 0, clickCount: 1, pointerType: 'pen' });
    } else {
      await pg.mouse.move(x0, y0);
      await pg.mouse.down();
      for (let i = 1; i <= steps; i++) {
        const u = i / steps;
        await pg.mouse.move(x0 + (x1 - x0) * u, y0 + (y1 - y0) * u);
        await pg.waitForTimeout(16);
      }
      await pg.waitForTimeout(300);
      await pg.mouse.up();
    }
    await cdp.detach();
    await rest(pg);

    return pg.evaluate(([before, lx1, ly1]) => {
      const kind = before.kind, p0 = before.p0, A = before.pose;
      const B = kind === 'H' ? window.orbiflow.gone() : window.orbiflow.model().st.view.slice(0, 9);
      const mul3 = (X, Y) => { const C = new Array(9); for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) C[3 * i + j] = X[3 * i] * Y[j] + X[3 * i + 1] * Y[3 + j] + X[3 * i + 2] * Y[6 + j]; return C; };
      const inv = (X) => (kind === 'E'
        ? [X[0], X[3], -(X[0] * X[2] + X[3] * X[5]), X[1], X[4], -(X[1] * X[2] + X[4] * X[5]), 0, 0, 1]
        : kind === 'S'
          ? [X[0], X[3], X[6], X[1], X[4], X[7], X[2], X[5], X[8]]
          : [X[0], X[3], -X[6], X[1], X[4], -X[7], -X[2], -X[5], X[8]]);
      const M = mul3(B, inv(A));
      const pNow = [M[0] * p0[0] + M[1] * p0[1] + M[2] * p0[2], M[3] * p0[0] + M[4] * p0[1] + M[5] * p0[2], M[6] * p0[0] + M[7] * p0[1] + M[8] * p0[2]];
      const scr = window.orbiflow.disc.toScreen(pNow);
      return scr ? Math.hypot(scr[0] - lx1, scr[1] - ly1) : 9999;
    }, [before, lx1, ly1]);
  };

  // 1. Pattern chart sweep (starting with his exact 552 Jets disc view from ledger.json repro!)
  const sweep = [
    ['552 Jets Disc (his view, c+0.2R → c+0.8R)', 'k=552&p=012&c=&print=jets&v=0_1.2977993095_0.0631538776_-0.3496183979&eye=-0.004_0.042_1_0.037&paused=1', [0.2, 0], [0.8, 0]],
    ['552 Klein Disc (c+0.2R → c+0.8R)', 'k=552&p=012&c=&chart=klein&print=chain', [0.2, 0], [0.8, 0]],
    ['552 UHP vertical (c+0.4R → c-0.4R)', 'k=552&p=012&c=&chart=uhp&print=chain', [0, 0.35], [0, -0.35]],
    ['552 UHP horizontal', 'k=552&p=012&c=&chart=uhp&print=chain', [-0.3, 0], [0.3, 0]],
    ['532 Globe', 'k=532&print=chain', [0.1, 0.1], [0.55, -0.25]],
    ['532 Stereo', 'k=532&chart=stereo&print=chain', [0.15, 0.1], [0.6, -0.25]],
    ['2222 Plane', 'k=2222&print=chain', [-0.25, 0.2], [0.45, -0.2]],
  ];

  for (const [label, hash, fromRel, toRel] of sweep) {
    const slips = {};
    for (const ptr of ['mouse', 'pen', 'touch']) {
      const { ctx, page: P } = await open(ipad, hash, true, true);
      await rest(P);
      slips[ptr] = await measureSlip(P, ptr, fromRel, toRel);
      await ctx.close();
    }
    ok(slips.mouse < 1.5 && slips.pen < 1.5 && slips.touch < 1.5,
      `${label}: mouse, pen, and finger all keep the exact grabbed point under them`,
      `(slip px — mouse: ${slips.mouse.toFixed(2)}, pen: ${slips.pen.toFixed(2)}, touch: ${slips.touch.toFixed(2)})`);
  }

  // 2. Surface (#c3) pointer agreement across mouse, pen, and touch
  {
    const turns = {};
    for (const ptr of ['mouse', 'pen', 'touch']) {
      const { ctx, page: P } = await open(ipad, 'k=552&print=chain&tab=surface&dec=1', true);
      await settled(P);
      const box = await P.locator('#c3').boundingBox();
      const x0 = box.x + box.width / 2 - 40, y0 = box.y + box.height / 2, x1 = x0 + 90;
      const q0 = await P.evaluate(() => [...window.orbiflow.stage.q, window.orbiflow.stage.view.zoom]);
      const cdp = await P.context().newCDPSession(P);
      if (ptr === 'touch') {
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x0, y: y0, id: 2 }] });
        for (let i = 1; i <= 10; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x0 + 9 * i, y: y0, id: 2 }] }); await P.waitForTimeout(16); }
        await P.waitForTimeout(250);
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      } else if (ptr === 'pen') {
        await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: x0, y: y0, button: 'left', buttons: 1, clickCount: 1, pointerType: 'pen' });
        for (let i = 1; i <= 10; i++) { await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: x0 + 9 * i, y: y0, button: 'left', buttons: 1, pointerType: 'pen' }); await P.waitForTimeout(16); }
        await P.waitForTimeout(250);
        await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: x1, y: y0, button: 'left', buttons: 0, clickCount: 1, pointerType: 'pen' });
      } else {
        await P.mouse.move(x0, y0); await P.mouse.down();
        for (let i = 1; i <= 10; i++) { await P.mouse.move(x0 + 9 * i, y0); await P.waitForTimeout(16); }
        await P.waitForTimeout(250); await P.mouse.up();
      }
      await cdp.detach();
      await settled(P);
      const q1 = await P.evaluate(() => [...window.orbiflow.stage.q, window.orbiflow.stage.view.zoom]);
      turns[ptr] = turnBy(q0, q1)[1];
      await ctx.close();
    }
    ok(turns.mouse > 0.5 && Math.abs(turns.pen - turns.mouse) < 0.02 && Math.abs(turns.touch - turns.mouse) < 0.02,
      'Surface (#c3): mouse, pen, and touch turn the 3D surface identically',
      `(rad — mouse: ${turns.mouse.toFixed(3)}, pen: ${turns.pen.toFixed(3)}, touch: ${turns.touch.toFixed(3)})`);
  }
}, 18);

import { section, ok, open, rest, settled } from '../harness.mjs';
import { pick, contextOf } from '../../lib/devices.mjs';
import { turnBy } from '../helpers/turn-by.mjs';

// His note of Mon 14 Dec 2026, 15:24 (n-1214-152434):
// "Pen and finger keep the point under them, as the mouse does (the disc; every view)"
// Quote: "the mouse always points at the same point … the pen doesn't always match"
section('his note of Mon 14 Dec 2026, 15:24 (n-1214-152434): pen and finger keep the grabbed point under them as the mouse does across Disc, Klein, UHP, Sphere, Plane, and Surface', async () => {
  const ipad = contextOf(pick('ipad-chrome')[0], { colorScheme: 'dark' });

  /**
   * Perform a drag (optionally multi-stroke or multi-leg) on `#c2` with `pointerType` ('mouse' | 'pen' | 'touch'),
   * hold 300 ms to settle, and measure grabbed point slip, hyperbolic/Euclidean displacement, and rotation drift.
   */
  const measureDrag = async (pg, pointerType, strokesRel, stepsPerLeg = 16) => {
    const geom = await pg.evaluate(() => {
      const r = document.getElementById('c2').getBoundingClientRect();
      const pv = window.orbiflow.paintView();
      const cx = Number.isFinite(pv.cx) ? pv.cx : r.width / 2;
      const cy = Number.isFinite(pv.cy) ? pv.cy : r.height / 2;
      const R = Number.isFinite(pv.Rpx) && pv.Rpx > 0 ? pv.Rpx * 0.95 : Math.min(r.width, r.height) * 0.45;
      return { left: r.left, top: r.top, cx: r.left + cx, cy: r.top + cy, R, Rpx: pv.Rpx || R, pv };
    });
    const toAbs = ([rx, ry]) => [geom.cx + rx * geom.R, geom.cy + ry * geom.R];
    const [x0, y0] = toAbs(strokesRel[0][0]);
    const lastSeg = strokesRel[strokesRel.length - 1];
    const [xEnd, yEnd] = toAbs(lastSeg[lastSeg.length - 1]);
    const lx0 = x0 - geom.left, ly0 = y0 - geom.top;
    const lxEnd = xEnd - geom.left, lyEnd = yEnd - geom.top;

    // Record the grabbed point in pattern/model coordinates before the drag
    const before = await pg.evaluate(([lx, ly]) => {
      const st = window.orbiflow.state(), kind = st.kind;
      const at = window.orbiflow.disc.toPoint(lx, ly);
      const pose = kind === 'H' ? window.orbiflow.gone() : window.orbiflow.model().st.view.slice(0, 9);
      return { kind, p0: at ? at.p.slice() : null, pose };
    }, [lx0, ly0]);

    const cdp = await pg.context().newCDPSession(pg);
    const send = async (evType, x, y) => {
      if (pointerType === 'touch') {
        if (evType === 'down') await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y, id: 1 }] });
        else if (evType === 'move') await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y, id: 1 }] });
        else await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      } else if (pointerType === 'pen') {
        if (evType === 'down') await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', buttons: 1, clickCount: 1, pointerType: 'pen' });
        else if (evType === 'move') await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, button: 'left', buttons: 1, pointerType: 'pen' });
        else await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', buttons: 0, clickCount: 1, pointerType: 'pen' });
      } else {
        if (evType === 'down') { await pg.mouse.move(x, y); await pg.mouse.down(); }
        else if (evType === 'move') await pg.mouse.move(x, y);
        else await pg.mouse.up();
      }
    };

    for (const seg of strokesRel) {
      const absPts = seg.map(toAbs);
      await send('down', absPts[0][0], absPts[0][1]);
      for (let leg = 1; leg < absPts.length; leg++) {
        const [ax, ay] = absPts[leg - 1], [bx, by] = absPts[leg];
        for (let i = 1; i <= stepsPerLeg; i++) {
          const u = i / stepsPerLeg;
          await send('move', ax + (bx - ax) * u, ay + (by - ay) * u);
          await pg.waitForTimeout(16);
        }
      }
      await pg.waitForTimeout(300);
      const end = absPts[absPts.length - 1];
      await send('up', end[0], end[1]);
      await pg.waitForTimeout(60);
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
      const slip = scr ? Math.hypot(scr[0] - lx1, scr[1] - ly1) : 9999;
      const rotDeg = Math.abs(Math.atan2(M[3] - M[1], M[0] + M[4]) * 180 / Math.PI);
      const disp = kind === 'H' ? Math.acosh(Math.max(1, M[8])) : Math.hypot(M[2], M[5]);
      return { slip, rotDeg, disp };
    }, [before, lxEnd, lyEnd]);
  };
  const measureSlip = async (pg, pointerType, startRel, endRel) => (await measureDrag(pg, pointerType, [[startRel, endRel]], 20)).slip;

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

  // 3. Rim round-trip anchoring (tangential, 2-stroke, cross-rim) across *642, 237, *238, 3333, 442, and *23∞
  const rimSweep = [
    ['*642 tangential rim (r=0.97R)', 'k=*642&p=k0-k1-k2&c=&print=jets&tc=c2.0.0.1&v=0_-2.7129055245_0.0109833009_1.4205737957&z=1.002&paused=1', [[[0.97, -0.14], [0.97, 0.14], [0.97, -0.14]]]],
    ['*642 2-stroke near rim', 'k=*642&p=k0-k1-k2&c=&print=jets&tc=c2.0.0.1&v=0_-2.7129055245_0.0109833009_1.4205737957&z=1.002&paused=1', [[[0.90, -0.10], [0.96, 0.10]], [[0.96, 0.10], [0.90, -0.10]]]],
    ['*642 cross-rim 0.90R->1.08R->0.90R', 'k=*642&p=k0-k1-k2&c=&print=chain&z=1.002', [[[0.90, 0], [1.08, 0], [0.90, 0]]]],
    ['237 tangential rim', 'k=237&print=chain', [[[0.96, -0.14], [0.96, 0.14], [0.96, -0.14]]]],
    ['*238 tangential rim', 'k=*238&p=k0-k1-k2&c=&print=chain', [[[0.96, -0.14], [0.96, 0.14], [0.96, -0.14]]]],
    ['3333 tangential rim', 'k=3333&print=chain', [[[0.96, -0.14], [0.96, 0.14], [0.96, -0.14]]]],
    ['*23∞ tangential rim', 'k=*23∞&print=chain', [[[0.95, -0.12], [0.95, 0.12], [0.95, -0.12]]]],
    ['442 Plane round trip', 'k=442&print=chain', [[[0.5, -0.2], [0.7, 0.2], [0.5, -0.2]]]],
  ];
  for (const [label, hash, strokes] of rimSweep) {
    const res = {};
    for (const ptr of ['mouse', 'pen', 'touch']) {
      const { ctx, page: P } = await open(ipad, hash, true, true);
      await rest(P);
      res[ptr] = await measureDrag(P, ptr, strokes, 12);
      await ctx.close();
    }
    const maxSlip = Math.max(res.mouse.slip, res.pen.slip, res.touch.slip);
    const maxRot = Math.max(res.mouse.rotDeg, res.pen.rotDeg, res.touch.rotDeg);
    const maxDisp = Math.max(res.mouse.disp, res.pen.disp, res.touch.disp);
    ok(maxSlip < 1.5 && maxRot < 0.5 && maxDisp < 0.02,
      `${label}: mouse, pen, and finger preserve anchor and pose across rim round trip`,
      `(max slip=${maxSlip.toFixed(2)}px, rot=${maxRot.toFixed(2)}°, disp=${maxDisp.toFixed(4)})`);
  }

  // 4. Fountain / Time+Color coset color preservation across fast near-rim drag on *642 Jets
  {
    const tcHash = 'k=*642&p=k0-k1-k2&c=&print=jets&tc=c2.0.0.1&v=0_-2.7129055245_0.0109833009_1.4205737957&z=1.002';
    const { ctx, page: P } = await open(ipad, tcHash, true, true);
    await P.waitForTimeout(1000);
    const sampleSign = async () => {
      const buf = await P.screenshot();
      return P.evaluate(async (b64) => {
        const img = new Image();
        img.src = 'data:image/png;base64,' + b64;
        await new Promise((r) => { img.onload = r; });
        const pv = window.orbiflow.paintView();
        const r = document.getElementById('c2').getBoundingClientRect();
        const c2d = document.createElement('canvas').getContext('2d');
        c2d.canvas.width = img.width; c2d.canvas.height = img.height;
        c2d.drawImage(img, 0, 0);
        const dpr = img.width / window.innerWidth;
        return [[-80, -80], [80, -80], [-80, 80], [0, -100]].map(([ox, oy]) => {
          const px = Math.round((r.left + pv.cx + ox) * dpr), py = Math.round((r.top + pv.cy + oy) * dpr);
          const d = c2d.getImageData(px - 10, py - 10, 21, 21).data;
          let rs = 0, bs = 0, n = 0;
          for (let i = 0; i < d.length; i += 4) { rs += d[i]; bs += d[i + 2]; n++; }
          return (rs - bs) / n;
        });
      }, buf.toString('base64'));
    };
    const before = await sampleSign();
    const geom = await P.evaluate(() => {
      const r = document.getElementById('c2').getBoundingClientRect(), pv = window.orbiflow.paintView();
      return { cx: r.left + pv.cx, cy: r.top + pv.cy, R: pv.Rpx };
    });
    await P.mouse.move(geom.cx + 0.985 * geom.R, geom.cy - 0.08 * geom.R);
    await P.mouse.down();
    await P.mouse.move(geom.cx + 0.985 * geom.R, geom.cy + 0.08 * geom.R);
    await P.waitForTimeout(100);
    await P.mouse.move(geom.cx + 0.985 * geom.R, geom.cy - 0.08 * geom.R);
    await P.waitForTimeout(300);
    await P.mouse.up();
    await P.waitForTimeout(500);
    const after = await sampleSign();
    await ctx.close();
    const samePolarity = before.every((b, i) => Math.abs(b) < 20 || (b * after[i] > 0));
    ok(samePolarity, '*642 Jets tc=c2.0.0.1 preserves fountain color coset polarity across fast rim drag',
      `(before=[${before.map((v) => v.toFixed(0)).join(',')}] after=[${after.map((v) => v.toFixed(0)).join(',')}])`);
  }
}, 24);

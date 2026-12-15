import { section, ok, open, settled } from '../harness.mjs';
import { pick, contextOf } from '../../lib/devices.mjs';
import { turnBy } from '../helpers/turn-by.mjs';

// His note of Mon 14 Dec 2026, 09:15 (n-1214-091547):
// "One set of gestures for the pattern's ball and the Surface view: two fingers keep spinning"
// Quote: "if I spin with two fingers, it stops spinning, so that logic is not reused"
section('his note of Mon 14 Dec 2026, 09:15 (n-1214-091547): two fingers spinning or pinching on the Surface view keep going after release as on the Pattern ball', async () => {
  const ipad = contextOf(pick('ipad-chrome')[0], { colorScheme: 'dark' });
  const DEG = Math.PI / 180;

  /**
   * Dispatch real-time two-finger touch spin/pinch on `#c3` (Surface canvas).
   * `w`: CW+ rad/ms; `z`: log-scale/ms; `ms`: move duration; `restMs`: pause before lift;
   * `gapMs`: staggered delay between 1st and 2nd finger lifting; `catchMs`: catching touch mid-coast.
   */
  const twoFingerSurface = (pg, o = {}) => pg.evaluate(async (o) => {
    const c = document.getElementById('c3'), r = c.getBoundingClientRect();
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    const fr = () => new Promise((res) => requestAnimationFrame(() => res(0)));
    const wait = (ms) => new Promise((res) => setTimeout(res, ms));
    const send = (type, id, pt) => c.dispatchEvent(new PointerEvent(type, {
      pointerId: id, pointerType: 'touch', isPrimary: id === 81,
      clientX: cx + pt[0], clientY: cy + pt[1],
      bubbles: true, cancelable: true, button: 0, buttons: type === 'pointerup' ? 0 : 1,
    }));
    const at = (t) => {
      const a = (o.w || 0) * t, rad = (o.r || 75) * Math.exp((o.z || 0) * t);
      return [[-rad * Math.cos(a), -rad * Math.sin(a)], [rad * Math.cos(a), rad * Math.sin(a)]];
    };
    const qOf = () => [...window.orbiflow.stage.q, window.orbiflow.stage.view.zoom];
    const q0 = qOf();
    const p0 = at(0);
    send('pointerdown', 81, p0[0]);
    send('pointerdown', 82, p0[1]);
    const t0 = performance.now();
    let t = 0;
    for (;;) {
      await fr();
      t = performance.now() - t0;
      const q = at(t);
      send('pointermove', 81, q[0]);
      send('pointermove', 82, q[1]);
      if (t >= (o.ms || 220)) break;
    }
    if (o.restMs) await wait(o.restMs);
    const pEnd = at(t);
    send('pointerup', 82, pEnd[1]);
    if (o.gapMs) await wait(o.gapMs);
    send('pointerup', 81, pEnd[0]);
    const q1 = qOf(), tUp = performance.now();
    let qCaught = null, selAfterCatch = 0;
    for (let i = 0; i < 600; i++) {
      await fr();
      if (o.catchMs && !qCaught && performance.now() - tUp >= o.catchMs) {
        qCaught = qOf();
        send('pointerdown', 83, [0, 0]);
        await wait(50);
        send('pointerup', 83, [0, 0]);
        selAfterCatch = window.orbiflow.state().sel.length;
      }
      if (!window.orbiflow.stage.loopState(performance.now()).animating && i > 8) break;
    }
    return { q0, q1, q2: qOf(), qCaught, selAfterCatch };
  }, o);

  // 1. His exact view: ooooooo Surface tab on iPad Chrome
  {
    const hash = 'k=ooooooo&p=aAh.bBi.cCj.dDk.eEl.fFm.gGn.hio.jkp.mnq.lqr.opr&c=2_0_1_o0/2_0_2_o1/2_0_3_o2/2_0_4_o3/2_0_5_o4/2_0_6_o5/2_0_7_o6/3.6_0_0/3.6_0_0/3.6_0_0/3.6_0_0/3.6_0_0/3.6_0_0/3.6_0_0/3.6_0_0/3.6_0_0/3.6_0_0/3.6_0_0&print=pebbles&marks=0&eye=2.33_-0.684_0.751_1.224&tab=surface&dec=1';
    const { ctx, page: P } = await open(ipad, hash, true);
    await settled(P);

    const cw = await twoFingerSurface(P, { w: 0.0038, ms: 220, gapMs: 25 });
    const cwUnder = -turnBy(cw.q0, cw.q1)[2], cwAfter = -turnBy(cw.q1, cw.q2)[2];
    ok(cwUnder > 0.35 && cwAfter > 1.0 && Math.abs(cwAfter - 0.0038 * 500) < 0.6,
      'ooooooo Surface (his view): two fingers spinning CW keep spinning after release (with 25 ms staggered lift)',
      `(under ${(cwUnder / DEG).toFixed(1)}°, coast ${(cwAfter / DEG).toFixed(1)}°)`);

    const ccw = await twoFingerSurface(P, { w: -0.0032, ms: 220 });
    const ccwAfter = -turnBy(ccw.q1, ccw.q2)[2];
    ok(ccwAfter < -0.9 && Math.abs(ccwAfter - (-0.0032 * 500)) < 0.55,
      'ooooooo Surface: two fingers spinning CCW keep spinning counter-clockwise after release',
      `(coast ${(ccwAfter / DEG).toFixed(1)}°)`);

    const pinch = await twoFingerSurface(P, { z: 0.002, ms: 200 });
    ok(pinch.q1[4] / pinch.q0[4] > 1.2 && pinch.q2[4] / pinch.q1[4] > 1.3,
      'ooooooo Surface: two fingers pinching keep zooming after release (ZOOM_RUN_TAU=250 ms)',
      `(zoom ${pinch.q0[4].toFixed(3)} → ${pinch.q1[4].toFixed(3)} → ${pinch.q2[4].toFixed(3)})`);

    const both = await twoFingerSurface(P, { w: 0.003, z: -0.0018, ms: 210 });
    const bAfter = -turnBy(both.q1, both.q2)[2];
    ok(bAfter > 0.8 && both.q2[4] / both.q1[4] < 0.8,
      'ooooooo Surface: simultaneous two-finger spin and pinch both keep going after release',
      `(coast ${(bAfter / DEG).toFixed(1)}°, zoom ${(both.q2[4] / both.q1[4]).toFixed(3)}x)`);

    const rested = await twoFingerSurface(P, { w: 0.0035, ms: 200, restMs: 120 });
    const restAfter = Math.abs(turnBy(rested.q1, rested.q2)[2]);
    ok(restAfter < 0.08,
      'ooooooo Surface: two fingers that rest before lifting stop cleanly without extra spin',
      `(after ${(restAfter / DEG).toFixed(2)}°)`);

    const caught = await twoFingerSurface(P, { w: 0.004, ms: 220, catchMs: 140 });
    const cAt = -turnBy(caught.q1, caught.qCaught)[2], cEnd = -turnBy(caught.q1, caught.q2)[2];
    ok(cAt > 0.2 && Math.abs(cEnd - cAt) < 0.08 && caught.selAfterCatch === 0,
      'ooooooo Surface: a finger tapping the spinning Surface stops it where it is without choosing',
      `(caught at ${(cAt / DEG).toFixed(1)}°, ended at ${(cEnd / DEG).toFixed(1)}°, sel=${caught.selAfterCatch})`);

    await ctx.close();
  }

  // 2. Reduced motion: two-finger spin stops cleanly on release
  {
    const { ctx, page: P } = await open({ ...ipad, reducedMotion: 'reduce' }, 'k=3333&print=chain&tab=surface&dec=1', true);
    await settled(P);
    const res = await twoFingerSurface(P, { w: 0.0038, ms: 220 });
    const under = -turnBy(res.q0, res.q1)[2], after = Math.abs(turnBy(res.q1, res.q2)[2]);
    ok(under > 0.3 && after < 0.25,
      'Surface with prefers-reduced-motion: two-finger spin turns under hand and does not coast after release',
      `(under ${(under / DEG).toFixed(1)}°, smoother settle only ${(after / DEG).toFixed(1)}°)`);
    await ctx.close();
  }
}, 14);

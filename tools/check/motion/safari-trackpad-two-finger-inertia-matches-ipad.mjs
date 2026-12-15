import { section, ok, open, rest, settled } from '../harness.mjs';
import { pick, contextOf } from '../../lib/devices.mjs';
import { turnBy } from '../helpers/turn-by.mjs';

// His note of Mon 14 Dec 2026, 14:18 (n-1214-141808):
// "On the M5 Safari, the two-fingered rotation works, but there is no inertia. So update the Safari two-finger
// rotation on the trackpad so it has inertia, and in general the two-fingered functionality matches the iPad as
// close as possible."
section('his note of Mon 14 Dec 2026, 14:18 (n-1214-141808): Safari two-finger trackpad twist and pinch release with iPad-matched inertia across Pattern and Surface', async () => {
  const laptop = contextOf(pick('laptop')[0], { colorScheme: 'dark' });
  const DEG = Math.PI / 180;

  /**
   * Dispatch real-time Safari gesturestart/gesturechange/gestureend over Pattern (`#c2`) at offset `(x, y)` px from
   * its middle. `w`: CW+ rad/ms; `z`: log-scale/ms; `ms`: duration; `restMs`: hold before gestureend; `catchMs`: send
   * a catching `gesturestart` this many ms after release.
   */
  const runPatternGesture = (pg, o = {}) => pg.evaluate(async (o) => {
    const c = document.getElementById('c2'), r = c.getBoundingClientRect();
    const px = r.left + r.width / 2 + (o.x || 0), py = r.top + r.height / 2 + (o.y || 0);
    const el = document.elementFromPoint(px, py) || c;
    const fr = () => new Promise((res) => requestAnimationFrame(() => res(0)));
    const wait = (ms) => new Promise((res) => setTimeout(res, ms));
    const st0 = window.orbiflow.state(), kind = st0.kind, pv = window.orbiflow.paintView();
    const pose = () => (kind === 'H' ? window.orbiflow.gone() : window.orbiflow.model().st.view.slice(0, 9));
    const mul3 = (A, B) => { const C = new Array(9); for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) C[3 * i + j] = A[3 * i] * B[j] + A[3 * i + 1] * B[3 + j] + A[3 * i + 2] * B[6 + j]; return C; };
    const inv = (A) => (kind === 'E' ? [A[0], A[3], -(A[0] * A[2] + A[3] * A[5]), A[1], A[4], -(A[1] * A[2] + A[4] * A[5]), 0, 0, 1]
      : kind === 'S' ? [A[0], A[3], A[6], A[1], A[4], A[7], A[2], A[5], A[8]]
        : [A[0], A[3], -A[6], A[1], A[4], -A[7], -A[2], -A[5], A[8]]);
    const motion = (A, B) => {
      const M = mul3(B, inv(A));
      if (kind === 'E') {
        const ang = Math.atan2(M[3], M[0]), co = M[0], si = M[3], det = 2 * (1 - co);
        if (det < 1e-12) return { ang, at: null };
        const fx = ((1 - co) * M[2] - si * M[5]) / det, fy = (si * M[2] + (1 - co) * M[5]) / det;
        return { ang, at: [fx * pv.scaleE, -fy * pv.scaleE] };
      }
      const cos = Math.max(-1, Math.min(1, (M[0] + M[4] + M[8] - 1) / 2)), abs = Math.acos(cos), sgn = M[3] - M[1] < 0 ? -1 : 1;
      if (abs < 1e-9) return { ang: 0, at: null };
      if (kind === 'S') return { ang: sgn * abs, at: null };
      const a = [M[0] - 1, M[1], M[2]], b = [M[3], M[4] - 1, M[5]];
      let p = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
      const n = Math.sqrt(Math.abs(p[2] * p[2] - p[0] * p[0] - p[1] * p[1])) * (p[2] < 0 ? -1 : 1);
      p = p.map((v) => v / n);
      const disc = !st0.chart || st0.chart === 'disc';
      return { ang: sgn * abs, at: disc && Number.isFinite(p[2]) ? [(p[0] / (1 + p[2])) * 2 * pv.originScale, (-p[1] / (1 + p[2])) * 2 * pv.originScale] : null };
    };
    const send = (type, rotation, scale) => {
      const ev = new Event(type, { bubbles: true, cancelable: true });
      Object.assign(ev, { rotation, scale, clientX: px, clientY: py });
      el.dispatchEvent(ev);
      return ev.defaultPrevented;
    };
    const P0 = pose(), z0 = st0.zoom;
    let taken = send('gesturestart', 0, 1) ? 1 : 0, sent = 1;
    const t0 = performance.now();
    let t = 0, lastRot = 0, lastScale = 1;
    for (;;) {
      await fr();
      t = performance.now() - t0;
      lastRot = ((o.w || 0) * t * 180) / Math.PI;
      lastScale = Math.exp((o.z || 0) * t);
      if (send('gesturechange', lastRot, lastScale)) taken++;
      sent++;
      if (t >= (o.ms || 200)) break;
    }
    if (o.restMs) await wait(o.restMs);
    if (send('gestureend', lastRot, lastScale)) taken++;
    sent++;
    const P1 = pose(), z1 = window.orbiflow.state().zoom, tUp = performance.now();
    let caughtAng = null;
    for (let i = 0; i < 600 && (window.orbiflow.state().moving || i < 8); i++) {
      await fr();
      if (o.catchMs && caughtAng === null && performance.now() - tUp >= o.catchMs) {
        caughtAng = motion(P1, pose()).ang;
        send('gesturestart', 0, 1);
        await wait(40);
        send('gestureend', 0, 1);
      }
    }
    const P2 = pose(), z2 = window.orbiflow.state().zoom;
    return {
      taken, sent,
      under: motion(P0, P1),
      after: motion(P1, P2),
      zUnder: z1 / z0,
      zAfter: z2 / z1,
      caughtAng,
    };
  }, o);

  // 1. His exact view (*732 Jets in Disc, paused): twist CW/CCW, off-center anchor, pinch, simultaneous twist+pinch, rest, catch
  {
    const { ctx, page: P } = await open(laptop, 'k=*732&p=k0-k1-k2&c=&print=jets&tc=g1_c2.1.0_t2.1.0&v=0_2.6357349633_0.0929709595_1.9870271893&z=0.894&eye=-0.394_0.354_1_0.151&paused=1', true, true);
    await rest(P);

    const cw = await runPatternGesture(P, { w: 0.0035, ms: 200, x: 75, y: -55 });
    const wantCw = -0.0035 * 500;
    const anchorOff = cw.after.at ? Math.hypot(cw.after.at[0] - 75, cw.after.at[1] - (-55)) : 999;
    ok(cw.taken === cw.sent && cw.after.ang < -1.0 && Math.abs(cw.after.ang - wantCw) < 0.45 && anchorOff < 2.0 && Math.abs(cw.zAfter - 1) < 1e-4,
      '*732 Jets (his view): Safari two-finger CW twist releases with iPad-matched spin inertia about the off-center pointer',
      `(under ${cw.under.ang.toFixed(3)} rad, coast ${cw.after.ang.toFixed(3)} rad vs ${wantCw.toFixed(3)}, anchor ${anchorOff.toFixed(2)} px off)`);

    const ccw = await runPatternGesture(P, { w: -0.003, ms: 200 });
    const wantCcw = 0.003 * 500;
    ok(ccw.after.ang > 0.9 && Math.abs(ccw.after.ang - wantCcw) < 0.4,
      '*732 Jets: CCW twist releases with matching counter-clockwise inertia',
      `(coast ${ccw.after.ang.toFixed(3)} rad vs ${wantCcw.toFixed(3)})`);

    const zm = await runPatternGesture(P, { z: 0.002, ms: 180 });
    ok(zm.zUnder > 1.25 && zm.zAfter > 1.35 && zm.zAfter < 2.05 && Math.abs(zm.after.ang) < 1e-4,
      '*732 Jets: Safari two-finger pinch releases with iPad-matched zoom inertia (no spurious turn)',
      `(zoom under ${zm.zUnder.toFixed(3)}x, coast ${zm.zAfter.toFixed(3)}x, turn ${zm.after.ang.toExponential(1)})`);

    const both = await runPatternGesture(P, { w: 0.0028, z: -0.0018, ms: 190 });
    ok(both.after.ang < -0.8 && both.zAfter < 0.78 && both.zAfter > 0.48,
      '*732 Jets: simultaneous twist and pinch release with both spin and zoom inertia together',
      `(coast turn ${both.after.ang.toFixed(3)} rad, zoom ${both.zAfter.toFixed(3)}x)`);

    const rested = await runPatternGesture(P, { w: 0.0035, ms: 180, restMs: 120 });
    ok(Math.abs(rested.under.ang) > 0.4 && Math.abs(rested.after.ang) < 1e-4,
      '*732 Jets: resting fingers before gestureend stops cleanly with zero drift',
      `(under ${rested.under.ang.toFixed(3)} rad, after ${rested.after.ang.toExponential(1)} rad)`);

    const caught = await runPatternGesture(P, { w: 0.004, ms: 200, catchMs: 140 });
    ok(caught.caughtAng !== null && Math.abs(caught.caughtAng) > 0.25 && Math.abs(caught.after.ang - caught.caughtAng) < 0.06,
      '*732 Jets: a new gesturestart mid-coast catches and stops the spin immediately',
      `(caught at ${caught.caughtAng?.toFixed(3)} rad, ended at ${caught.after.ang.toFixed(3)} rad)`);

    await ctx.close();
  }

  // 2. Surface (#c3) on the same *732 view (opened with tab=surface so #c3 is active): roll inertia, pinch inertia, rest stop, and catch
  {
    const { ctx, page: P } = await open(laptop, 'k=*732&p=k0-k1-k2&c=&print=jets&tc=g1_c2.1.0_t2.1.0&v=0_2.6357349633_0.0929709595_1.9870271893&z=0.894&eye=-0.394_0.354_1_0.151&paused=1&tab=surface', true);
    await settled(P);
    const runSurfaceGesture = (o = {}) => P.evaluate(async (o) => {
      const c = document.getElementById('c3');
      const fr = () => new Promise((res) => requestAnimationFrame(() => res(0)));
      const wait = (ms) => new Promise((res) => setTimeout(res, ms));
      const send = (type, rotation, scale) => {
        const e = new Event(type, { bubbles: true, cancelable: true });
        e.rotation = rotation; e.scale = scale;
        c.dispatchEvent(e);
        return e.defaultPrevented;
      };
      const snapView = () => { const v = window.orbiflow.stage.view; return [v.az, v.el, v.roll || 0, v.zoom]; };
      const qOf = () => [...window.orbiflow.stage.q, window.orbiflow.stage.view.zoom];
      const q0 = qOf();
      send('gesturestart', 0, 1);
      const t0 = performance.now();
      let t = 0, lastRot = 0, lastScale = 1;
      for (;;) {
        await fr();
        t = performance.now() - t0;
        lastRot = ((o.w || 0) * t * 180) / Math.PI;
        lastScale = Math.exp((o.z || 0) * t);
        send('gesturechange', lastRot, lastScale);
        if (t >= (o.ms || 200)) break;
      }
      if (o.restMs) await wait(o.restMs);
      send('gestureend', lastRot, lastScale);
      const q1 = qOf(), tUp = performance.now();
      let qCaught = null;
      for (let i = 0; i < 600; i++) {
        await fr();
        if (o.catchMs && !qCaught && performance.now() - tUp >= o.catchMs) {
          qCaught = qOf();
          send('gesturestart', 0, 1);
          await wait(40);
          send('gestureend', 0, 1);
        }
        const st = window.orbiflow.stage.loopState(performance.now());
        if (!st.animating && i > 6) break;
      }
      return { q0, q1, q2: qOf(), qCaught, v: snapView() };
    }, o);

    const sTwist = await runSurfaceGesture({ w: 0.0035, ms: 200 });
    const sUnder = -turnBy(sTwist.q0, sTwist.q1)[2], sAfter = -turnBy(sTwist.q1, sTwist.q2)[2];
    ok(sUnder > 0.4 && sAfter > 1.0 && Math.abs(sAfter - 0.0035 * 500) < 0.55,
      'Surface (#c3): Safari two-finger twist releases with iPad-matched roll inertia',
      `(under ${(sUnder / DEG).toFixed(1)}°, coast ${(sAfter / DEG).toFixed(1)}°)`);

    const sPinch = await runSurfaceGesture({ z: 0.002, ms: 180 });
    ok(sPinch.q1[4] / sPinch.q0[4] > 1.2 && sPinch.q2[4] / sPinch.q1[4] > 1.3,
      'Surface (#c3): Safari two-finger pinch releases with zoom inertia',
      `(zoom ${sPinch.q0[4].toFixed(3)} → ${sPinch.q1[4].toFixed(3)} → ${sPinch.q2[4].toFixed(3)})`);

    const sRest = await runSurfaceGesture({ w: 0.0035, ms: 180, restMs: 120 });
    const sRestAfter = Math.abs(turnBy(sRest.q1, sRest.q2)[2]);
    ok(sRestAfter < 0.08, 'Surface (#c3): resting before gestureend stops cleanly with no roll coast', `(after ${(sRestAfter / DEG).toFixed(2)}°)`);

    const sCatch = await runSurfaceGesture({ w: 0.004, ms: 200, catchMs: 140 });
    const sAtCatch = -turnBy(sCatch.q1, sCatch.qCaught)[2], sAtEnd = -turnBy(sCatch.q1, sCatch.q2)[2];
    ok(sAtCatch > 0.2 && Math.abs(sAtEnd - sAtCatch) < 0.08,
      'Surface (#c3): gesturestart catches active roll inertia immediately',
      `(caught at ${(sAtCatch / DEG).toFixed(1)}°, ended at ${(sAtEnd / DEG).toFixed(1)}°)`);

    await settled(P);
    await ctx.close();
  }

  // 3. Pattern chart & geometry sweep: Flat (2222), UHP (3333), Sphere (532), Frieze (*22i zoom-only)
  for (const [label, hash, expectSpin] of [
    ['2222 Plane', 'k=2222&print=chain', true],
    ['3333 UHP', 'k=3333&print=chain&chart=uhp', true],
    ['532 Globe', 'k=532&print=chain', true],
    ['*22i Frieze (zoom only)', 'k=*22i&print=chain', false],
  ]) {
    const { ctx, page: P } = await open(laptop, hash, true, true);
    await rest(P);
    const res = await runPatternGesture(P, { w: 0.003, z: 0.0018, ms: 190 });
    if (expectSpin) {
      ok(res.after.ang < -0.8 && res.zAfter > 1.25, `${label}: twist and pinch both release with inertia`, `(coast turn ${res.after.ang.toFixed(3)} rad, zoom ${res.zAfter.toFixed(3)}x)`);
    } else {
      ok(Math.abs(res.under.ang) < 1e-6 && Math.abs(res.after.ang) < 1e-6 && res.zAfter > 1.25,
        `${label}: pinch releases with zoom inertia while frieze stays upright (0 turn)`,
        `(turn ${res.after.ang.toExponential(1)}, zoom coast ${res.zAfter.toFixed(3)}x)`);
    }
    await ctx.close();
  }
}, 14);

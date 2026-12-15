import { section, ok, open, rest } from '../harness.mjs';
import { pick, contextOf } from '../../lib/devices.mjs';

// His note of Mon 14 Dec 2026, 21:38 (n-1214-213820):
// "maybe for the Riemann sphere, the direction of spin I give should be relative to the axis of the sphere,
// so I should be able to put it on a spin and then manually rotate it up, and to have it rotate around the same
// axis but by shifting, I can just shift the axis ... and maybe the control below can let me pick the axis."
section('his note of Mon 14 Dec 2026, 21:38 (n-1214-213820): on Riemann\'s sphere, Play spins about a sphere-fixed axis carried by hand turns and chosen by the dial', async () => {
  const laptop = contextOf(pick('laptop')[0], { colorScheme: 'dark' });

  const sampleAxis = (pg) => pg.evaluate(() => {
    const fn = window.orbiflow;
    const p = fn.play();
    const R = fn.disc && fn.disc.euclidGeom ? fn.disc.euclidGeom().riemannView : null;
    if (!p || !p.axis || !R) return null;
    const a = p.axis;
    // Sphere-fixed axis = R^T * a
    const aS = [
      R[0] * a[0] + R[3] * a[1] + R[6] * a[2],
      R[1] * a[0] + R[4] * a[1] + R[7] * a[2],
      R[2] * a[0] + R[5] * a[1] + R[8] * a[2],
    ];
    return { axis: a.slice(), sphereAxis: aS, R: R.slice(), spin: !!p.spin, dirFlips: p.dirFlips || 0, done: p.done };
  });

  const angDeg = (u, v) => {
    const d = Math.max(-1, Math.min(1, u[0] * v[0] + u[1] * v[1] + u[2] * v[2]));
    return (Math.acos(d) * 180) / Math.PI;
  };

  const dragUp = async (pg, dyPx = -140, dxPx = 60) => {
    const box = await pg.locator('#c2').boundingBox();
    const cx = box.x + box.width / 2, cy = box.y + box.height / 2;
    await pg.mouse.move(cx, cy);
    await pg.mouse.down();
    for (let i = 1; i <= 8; i++) {
      await pg.mouse.move(cx + (dxPx * i) / 8, cy + (dyPx * i) / 8);
      await pg.waitForTimeout(14);
    }
    await pg.mouse.up();
    await pg.waitForTimeout(350);
  };

  // 1. His exact view (episode 18318): 442 Clocks on Riemann sphere, tilted ball, rate=16, dir=0, play=1
  {
    const hash = 'k=442&chart=riemann&print=clocks&marks=0&tc=c4.1.1_t4.1.1&v=2.3576165_-0.2764798_0&ball=0.6963037_0.6166644_0.3249628_0.1711295&z=0.732&eye=-0.13_-0.165_1_0.054&rate=16&dir=0&play=1';
    const { ctx, page: P } = await open(laptop, hash, true, true);
    await P.waitForFunction(() => { const p = window.orbiflow.play(); return !!p && p.kind === 'go' && p.done > 0.05; }, null, { timeout: 15000 });
    const s0 = await sampleAxis(P);
    await P.waitForTimeout(250);
    const s1 = await sampleAxis(P);

    // Axis must be sphere +Y ([0, 1, 0] in sphere frame for dir=0), NOT screen [0, 1, 0], and invariant across Play frames.
    const errSphere0 = angDeg(s0.sphereAxis, [0, 1, 0]);
    const driftSpin = angDeg(s0.sphereAxis, s1.sphereAxis);
    const offScreenY = angDeg(s0.axis, [0, 1, 0]);
    ok(!!s0 && errSphere0 < 1 && driftSpin < 1 && offScreenY > 40 && s1.done > s0.done,
      '442 Clocks Riemann (episode 18318): dir=0 spins about sphere +Y axis (tilted with ball=), not screen vertical',
      `(sphereErr=${errSphere0.toFixed(2)}°, drift=${driftSpin.toFixed(2)}°, vsScreenY=${offScreenY.toFixed(1)}°)`);

    // Drag the sphere up + right: view-space axis tilts with the hand while sphere-fixed axis stays invariant!
    await dragUp(P, -150, 75);
    const s2 = await sampleAxis(P);
    await P.waitForTimeout(250);
    const s3 = await sampleAxis(P);
    const viewTilt = angDeg(s1.axis, s2.axis);
    const errAfterDrag = angDeg(s2.sphereAxis, [0, 1, 0]);
    const driftAfterDrag = angDeg(s2.sphereAxis, s3.sphereAxis);
    ok(viewTilt > 12 && errAfterDrag < 1.5 && driftAfterDrag < 1 && s3.done > s2.done && s3.dirFlips === 0,
      '442 Clocks Riemann: manual drag tilts the spin axis while keeping it locked to the sphere with 0 dir flips',
      `(viewTilt=${viewTilt.toFixed(1)}°, sphereErr=${errAfterDrag.toFixed(2)}°, postDrift=${driftAfterDrag.toFixed(2)}°, flips=${s3.dirFlips})`);

    // Trackpad wheel also tilts the sphere's axis rather than snapping it back to screen plane!
    await P.evaluate(async () => {
      const c = document.getElementById('c2'), r = c.getBoundingClientRect();
      const x = r.left + r.width / 2, y = r.top + r.height / 2;
      const el = document.elementFromPoint(x, y) || c;
      const fr = () => new Promise((res) => requestAnimationFrame(() => res(0)));
      for (let i = 0; i < 10; i++) {
        const e = new WheelEvent('wheel', { bubbles: true, cancelable: true, clientX: x, clientY: y, deltaX: 0, deltaY: -22, deltaMode: 0 });
        Object.defineProperty(e, 'wheelDeltaY', { value: 66 });
        el.dispatchEvent(e);
        await fr();
      }
    });
    await P.waitForTimeout(450);
    const sW = await sampleAxis(P);
    const wheelTilt = angDeg(s3.axis, sW.axis);
    const errAfterWheel = angDeg(sW.sphereAxis, [0, 1, 0]);
    ok(wheelTilt > 5 && errAfterWheel < 1.5 && sW.dirFlips === 0,
      '442 Clocks Riemann: trackpad wheel tilts the sphere\'s spin axis instead of resetting it to screen coords',
      `(wheelTilt=${wheelTilt.toFixed(1)}°, sphereErr=${errAfterWheel.toFixed(2)}°, flips=${sW.dirFlips})`);

    // Dial below Play selects an orthogonal axis (dir=90 -> sphere [-1, 0, 0]) relative to the sphere's current pose
    await P.evaluate(() => window.orbiflow.path.set({ rate: 16, dir: 90 }));
    await P.waitForTimeout(200);
    const sD = await sampleAxis(P);
    const errDir90 = angDeg(sD.sphereAxis, [-1, 0, 0]);
    const orthoDeg = angDeg(sW.axis, sD.axis);
    ok(errDir90 < 1.5 && Math.abs(orthoDeg - 90) < 2,
      '442 Clocks Riemann: Play dial (dir=90) switches to the sphere\'s orthogonal equatorial axis [-1, 0, 0]',
      `(errDir90=${errDir90.toFixed(2)}°, angleFromDir0=${orthoDeg.toFixed(1)}°)`);
    await ctx.close();
  }

  // 2. Wallpaper sibling (*632) + Rosette class sweep (5. and *3.) on Riemann sphere
  {
    const { ctx, page: W } = await open(laptop, 'k=*632&chart=riemann&print=scrolls&marks=0&play=1', true, true);
    await W.waitForFunction(() => { const p = window.orbiflow.play(); return !!p && p.kind === 'go' && p.done > 0.05; }, null, { timeout: 15000 });
    const a0 = await sampleAxis(W);
    await dragUp(W, -130, -70);
    const a1 = await sampleAxis(W);
    ok(angDeg(a0.axis, a1.axis) > 10 && angDeg(a0.sphereAxis, a1.sphereAxis) < 1.5,
      '*632 Scrolls Riemann: hand drag tilts spin axis while keeping sphere-fixed axis invariant',
      `(viewTilt=${angDeg(a0.axis, a1.axis).toFixed(1)}°, sphereDrift=${angDeg(a0.sphereAxis, a1.sphereAxis).toFixed(2)}°)`);
    await ctx.close();
  }

  for (const sig of ['5.', '*3.']) {
    const { ctx, page: R } = await open(laptop, `k=${sig}&chart=riemann&print=scrolls&marks=0&play=1`, true, true);
    await R.waitForFunction(() => { const p = window.orbiflow.play(); return !!p && p.kind === 'go' && p.done > 0.05; }, null, { timeout: 15000 });
    const r0 = await sampleAxis(R);
    await dragUp(R, 140, 80);
    const r1 = await sampleAxis(R);
    await R.waitForTimeout(250);
    const r2 = await sampleAxis(R);
    ok(r0 && r0.spin && angDeg(r0.sphereAxis, [0, 0, 1]) < 1 && angDeg(r0.axis, r1.axis) > 12 && angDeg(r1.sphereAxis, [0, 0, 1]) < 1.5 && r2.done > r1.done,
      `Rosette ${sig} Riemann: Play spins about sphere polar axis [0,0,1] and hand drag tilts the pole cleanly`,
      `(initErr=${angDeg(r0.sphereAxis, [0, 0, 1]).toFixed(2)}°, viewTilt=${angDeg(r0.axis, r1.axis).toFixed(1)}°, postErr=${angDeg(r1.sphereAxis, [0, 0, 1]).toFixed(2)}°)`);
    await ctx.close();
  }
}, 5);

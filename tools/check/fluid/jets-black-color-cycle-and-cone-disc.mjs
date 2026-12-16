import { section, ok, open } from '../harness.mjs';

// ---- n-1214-224006: 336 with time-colorings (c6.2.2, c3.1.2) and peer cone-point / collar orbifolds
// cycle black and bright ink equally without turning the cone-point disc into a static non-black pond.
section('his note of Mon 14 Dec 2026, 22:40 (n-1214-224006): 336 Jets with collars and peer cone-point orbifolds cycle black and colour equally without a blurry non-black pond', async () => {
  const upJ = (pg) => pg.waitForFunction(() => {
    const s = window.orbiflow?.state?.(), fl = window.orbiflow?.fluid?.(), j = window.orbiflow?.jets?.();
    return s?.print === 'jets' && fl?.ready && fl?.active && !s?.moving && j?.on && (j.jets?.length || 0) > 0;
  });

  const sampleCycle = async (pg) => {
    await pg.evaluate(() => { for (let i = 0; i < 6; i++) window.orbiflow.jetsStep(120); });
    const samples = [];
    for (let sIdx = 0; sIdx < 5; sIdx++) {
      if (sIdx > 0) await pg.evaluate(() => window.orbiflow.jetsStep(90));
      await pg.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
      samples.push(await pg.evaluate(() => {
        const shot = window.orbiflow.shot();
        const st2 = document.getElementById('stage2').getBoundingClientRect();
        const pv = window.orbiflow.paintView ? window.orbiflow.paintView() : null;
        const sc = window.orbiflow.scene ? window.orbiflow.scene() : null;
        const W = shot.w, H = shot.data.length / (4 * W);
        const kx = W / st2.width, ky = H / st2.height;
        let cx = W * 0.5, cy = H * 0.5, R = Math.min(W, H) * 0.44;
        if (pv && Number.isFinite(pv.cx) && Number.isFinite(pv.cy)) {
          cx = (pv.cx - st2.left) * kx;
          cy = (pv.cy - st2.top) * ky;
          if (Number.isFinite(pv.Rpx) && pv.Rpx > 20) R = pv.Rpx * kx;
        }
        let conePt = null;
        if (sc?.cones?.length && window.orbiflow.disc?.toScreen) {
          const maxOrd = Math.max(...sc.cones.map((c) => c.order || 0));
          let bestD = Infinity;
          for (const c of sc.cones) {
            if ((c.order || 0) !== maxOrd) continue;
            const pt = window.orbiflow.disc.toScreen(c.p || c.q);
            if (!pt) continue;
            const sx = (pt[0] - st2.left) * kx, sy = (pt[1] - st2.top) * ky;
            if (sx < 0 || sx >= W || sy < 0 || sy >= H) continue;
            const d = Math.hypot(sx - cx, sy - cy);
            if (d < bestD) { bestD = d; conePt = [sx, sy]; }
          }
        }
        const statsAt = (px0, py0, rMax) => {
          let n = 0, sumL = 0, nearBlack = 0, bright = 0;
          const x0 = Math.max(0, Math.floor(px0 - rMax)), x1 = Math.min(W - 1, Math.ceil(px0 + rMax));
          const y0 = Math.max(0, Math.floor(py0 - rMax)), y1 = Math.min(H - 1, Math.ceil(py0 + rMax));
          for (let y = y0; y <= y1; y += 2) {
            for (let x = x0; x <= x1; x += 2) {
              if (Math.hypot(x - px0, y - py0) > rMax) continue;
              const i = (y * W + x) * 4;
              const l = (0.299 * shot.data[i] + 0.587 * shot.data[i + 1] + 0.114 * shot.data[i + 2]) / 255;
              sumL += l; n++;
              if (l < 0.08) nearBlack++;
              if (l > 0.30) bright++;
            }
          }
          return n ? { meanL: sumL / n, blackPct: (100 * nearBlack) / n, brightPct: (100 * bright) / n } : null;
        };
        const target = conePt || [cx, cy];
        const fl = window.orbiflow.fluid(), j = window.orbiflow.jets();
        return {
          lost: fl.lost,
          wells: j.wells?.length || 0,
          disc: statsAt(cx, cy, R * 0.9),
          cone: statsAt(target[0], target[1], Math.min(W, H) * 0.06),
        };
      }));
    }
    const avg = (sel, key) => {
      const vals = samples.map(sel).filter(Boolean);
      return vals.reduce((a, v) => a + v[key], 0) / vals.length;
    };
    return {
      lost: samples.some((s) => s.lost),
      wells: samples[0].wells,
      discMeanL: avg((s) => s.disc, 'meanL'),
      discBlack: avg((s) => s.disc, 'blackPct'),
      discBright: avg((s) => s.disc, 'brightPct'),
      coneMeanL: avg((s) => s.cone, 'meanL'),
      coneBlack: avg((s) => s.cone, 'blackPct'),
      coneMaxBlack: Math.max(...samples.map((s) => s.cone.blackPct)),
    };
  };

  const vp = { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2, colorScheme: 'dark' };
  const tcCases = [
    { name: '336 c6.2.2', wantWells: 3, hash: 'k=336&p=012&c=&print=jets&visc=1&tc=c6.2.2&v=0_0.5927145469_1.1983643697_1.5594649303&z=0.904&eye=-0.057_-0.037_1_2.498' },
    { name: '336 c3.1.2', wantWells: 5, hash: 'k=336&p=012&c=&print=jets&visc=1&tc=c3.1.2&v=0_-1.0878144334_1.1898803606_-1.5664733087&z=2.587&eye=-0.057_-0.037_1_2.498' },
  ];
  let tcBad = '', tcSummary = '';
  for (const c of tcCases) {
    const { ctx, page } = await open(vp, c.hash, true, true);
    await upJ(page);
    const r = await sampleCycle(page);
    await ctx.close();
    const desc = `${c.name}: wells ${r.wells}, disc black ${r.discBlack.toFixed(1)}% / bright ${r.discBright.toFixed(1)}%, cone black ${r.coneBlack.toFixed(1)}% (max ${r.coneMaxBlack.toFixed(1)}%, meanL ${r.coneMeanL.toFixed(3)})`;
    tcSummary += ` ${desc};`;
    if (r.lost || r.wells !== c.wantWells || r.discBlack < 25 || r.discBright < 10 || r.coneBlack < 25 || r.coneMaxBlack < 40 || r.coneMeanL > 0.30) {
      tcBad += ` ${desc} (lost=${r.lost});`;
    }
  }
  ok(!tcBad, '336 with time-colorings c6.2.2 and c3.1.2 deduplicate cone-point wells and cycle the cone disc cleanly between black and bright ink', tcBad || `(${tcSummary.trim()})`);

  const peerSigs = ['336', '632', '248', '237', '444', '3333', '432', '6.'];
  const { ctx: pc, page: P } = await open(vp, `k=${peerSigs[0]}&print=jets`, true, true);
  let peerBad = '', peerSummary = '';
  for (let i = 0; i < peerSigs.length; i++) {
    const sig = peerSigs[i];
    if (i > 0) await P.evaluate(([h]) => { location.hash = h; }, [`k=${sig}&print=jets`]);
    await upJ(P);
    const r = await sampleCycle(P);
    const desc = `${sig}: disc black ${r.discBlack.toFixed(1)}% / bright ${r.discBright.toFixed(1)}%, cone black ${r.coneBlack.toFixed(1)}%`;
    peerSummary += ` ${desc};`;
    if (r.lost || r.discBlack < 20 || r.discBright < 10 || r.coneBlack < 20) {
      peerBad += ` ${desc} (lost=${r.lost});`;
    }
  }
  await pc.close();
  ok(!peerBad, 'across cone-point and collar orbifolds (336, 632, 248, 237, 444, 3333, 432, 6•), both whole disc and highest-order cone-point disc cycle black and bright fluid', peerBad || `(${peerSummary.trim()})`);
}, 16);

import { contextOf, pick as pickDevices } from '../../lib/devices.mjs';
import { section, errors, ok, waitFrames, openBare } from '../harness.mjs';
import { detectEdgeStripPair } from '../../../src/edge-color-band.js';

// Inspect all four edges of the live composited `.chain-gl` canvas via `detectEdgeStripPair` using a
// multi-phase interior control block (identical to the page's Principle 10 `edge-color-band` PBO probe),
// plus the page's recorded live anomalies.
async function measureCanvasEdges(page) {
  const shot = await page.locator('.chain-gl').screenshot();
  const b64 = shot.toString('base64');
  const raw = await page.evaluate(async (pngB64) => {
    const img = new Image();
    img.src = 'data:image/png;base64,' + pngB64;
    await img.decode();
    const w = img.width, h = img.height;
    const cv = document.querySelector('.chain-gl');
    const rect = cv ? cv.getBoundingClientRect() : { width: w };
    const dpr = rect.width > 0 ? w / rect.width : 1;
    const depth = Math.max(16, Math.min(64, Math.floor(Math.min(w, h) / 4), Math.round(24 * dpr)));
    const midHDepth = Math.min(Math.floor(h / 2), depth + Math.round(104 * dpr));
    const midVDepth = Math.min(Math.floor(w / 2), depth + Math.round(104 * dpr));
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(img, 0, 0);
    const enc = (u8) => {
      let s = '';
      for (let i = 0; i < u8.length; i += 8192) s += String.fromCharCode(...u8.subarray(i, i + 8192));
      return btoa(s);
    };
    const grab = (x, y, gw, gh) => enc(g.getImageData(x, y, gw, gh).data);
    const midHTop = Math.max(0, (h - midHDepth) >> 1);
    const midVLeft = Math.max(0, (w - midVDepth) >> 1);
    const midHBlock = grab(0, midHTop, w, midHDepth);
    const midVBlock = grab(midVLeft, 0, midVDepth, h);
    const fid = window.orbiflow?.fidelity?.get?.() || {};
    const anoms = (fid.anomalies || []).filter((a) => a.kind === 'edge-color-band');
    const st = window.orbiflow?.state?.() || {};
    return {
      w, h, dpr, depth, midHDepth, midVDepth,
      anomCount: anoms.length,
      anoms: anoms.slice(0, 3),
      renderPath: st.renderPath || '',
      strips: {
        bottom: { w, h: depth, edge: grab(0, h - depth, w, depth), mid: midHBlock, midW: w, midH: midHDepth },
        top: { w, h: depth, edge: grab(0, 0, w, depth), mid: midHBlock, midW: w, midH: midHDepth },
        left: { w: depth, h, edge: grab(0, 0, depth, h), mid: midVBlock, midW: midVDepth, midH: h },
        right: { w: depth, h, edge: grab(w - depth, 0, depth, h), mid: midVBlock, midW: midVDepth, midH: h },
      },
    };
  }, b64);

  const edges = {};
  let worst = null;
  for (const edge of ['bottom', 'top', 'left', 'right']) {
    const s = raw.strips[edge];
    const eBuf = new Uint8Array(Buffer.from(s.edge, 'base64'));
    const mBuf = new Uint8Array(Buffer.from(s.mid, 'base64'));
    edges[edge] = detectEdgeStripPair(eBuf, mBuf, s.w, s.h, {
      edge, dpr: raw.dpr, bandCssPx: 8, flipY: false, midW: s.midW, midH: s.midH,
    });
    if (!worst || edges[edge].excessCssPx > worst.excessCssPx) worst = edges[edge];
  }
  return { anomCount: raw.anomCount, anoms: raw.anoms, renderPath: raw.renderPath, edges, worst };
}

section('his note of Mon 14 Dec 2026, 20:46 (n-1214-204632: "442 scrolls ... strip at the very bottom ... colors are inverted"): plane motion-blur shutter wraps by the colour+time-preserving sublattice across edges, headings, paces, prints, wallpapers, friezes and zoom', async () => {
  const err0 = errors.length;
  const px10 = contextOf(pickDevices('pixel-10')[0]);
  const darkPx = { ...px10, colorScheme: 'dark' };
  const lightPx = { ...px10, colorScheme: 'light' };

  // 1. His exact 442 tc=c2.1.0 Scrolls view across all 4 Play headings, both sharp-band pace (rate=4) and
  // fast normalized pace (rate=16), light theme, and high zoom (z=2.5 where sublattice cell > viewport)
  const headingCases = [
    ['442 c2 r=4 dir=270 dark', darkPx, 'k=442&print=scrolls&marks=0&tc=c2.1.0&v=26.9040046_-0.7071068_0&eye=0.246_0.224_1_0.252&rate=4&dir=270&play=1'],
    ['442 c2 r=4 dir=90 dark', darkPx, 'k=442&print=scrolls&marks=0&tc=c2.1.0&v=26.9040046_-0.7071068_0&eye=0.246_0.224_1_0.252&rate=4&dir=90&play=1'],
    ['442 c2 r=4 dir=0 dark', darkPx, 'k=442&print=scrolls&marks=0&tc=c2.1.0&v=26.9040046_-0.7071068_0&eye=0.246_0.224_1_0.252&rate=4&dir=0&play=1'],
    ['442 c2 r=4 dir=180 dark', darkPx, 'k=442&print=scrolls&marks=0&tc=c2.1.0&v=26.9040046_-0.7071068_0&eye=0.246_0.224_1_0.252&rate=4&dir=180&play=1'],
    ['442 c2 r=16 dir=270 dark', darkPx, 'k=442&print=scrolls&marks=0&tc=c2.1.0&v=26.9040046_-0.7071068_0&eye=0.246_0.224_1_0.252&rate=16&dir=270&play=1'],
    ['442 c2 r=16 dir=90 dark', darkPx, 'k=442&print=scrolls&marks=0&tc=c2.1.0&v=26.9040046_-0.7071068_0&eye=0.246_0.224_1_0.252&rate=16&dir=90&play=1'],
    ['442 c2 r=16 dir=0 dark', darkPx, 'k=442&print=scrolls&marks=0&tc=c2.1.0&v=26.9040046_-0.7071068_0&eye=0.246_0.224_1_0.252&rate=16&dir=0&play=1'],
    ['442 c2 r=16 dir=180 dark', darkPx, 'k=442&print=scrolls&marks=0&tc=c2.1.0&v=26.9040046_-0.7071068_0&eye=0.246_0.224_1_0.252&rate=16&dir=180&play=1'],
    ['442 c2 r=4 dir=270 light', lightPx, 'k=442&print=scrolls&marks=0&tc=c2.1.0&v=26.9040046_-0.7071068_0&eye=0.246_0.224_1_0.252&rate=4&dir=270&play=1'],
    ['442 c2 z=2.5 r=4 dir=270', darkPx, 'k=442&print=scrolls&marks=0&tc=c2.1.0&z=2.5&rate=4&dir=270&play=1'],
  ];
  const badHeading = [];
  const saidHeading = [];
  for (const [label, devOpts, hash] of headingCases) {
    const { ctx, page: P } = await openBare(devOpts, hash);
    await waitFrames(P, 20);
    await P.waitForTimeout(1400);
    const m = await measureCanvasEdges(P);
    saidHeading.push(`${label}: anom=${m.anomCount}, worst=${m.worst.edge} ${m.worst.excessCssPx}px`);
    if (m.anomCount > 0 || m.worst.detected) {
      badHeading.push(`${label}: anom=${m.anomCount} worst=${m.worst.edge}(flip=${m.worst.flipCssPx}px, mid=${m.worst.midFlipCssPx}px, excess=${m.worst.excessCssPx}px, share=${m.worst.flipShare})`);
    }
    await ctx.close();
  }
  ok(badHeading.length === 0, '442 tc=c2.1.0 Scrolls keeps true scroll colours across all four Play edges at both rate=4 and rate=16, light theme, and z=2.5 zoom with zero edge-color-band anomalies', badHeading.length ? badHeading.join('; ') : `(${saidHeading.join('; ')})`);

  // 2. Principle 0 sweep across other coloured wallpapers, a coloured frieze, Clocks, and a motif print
  const sweepCases = [
    ['2222 c2 scrolls r=4', darkPx, 'k=2222&print=scrolls&marks=0&tc=c2.1.0.0&rate=4&dir=270&play=1'],
    ['*442 c2 scrolls r=16', darkPx, 'k=*442&print=scrolls&marks=0&tc=c2.1.0.1&rate=16&dir=270&play=1'],
    ['o c3 scrolls r=4', darkPx, 'k=o&print=scrolls&marks=0&tc=c3.1.2&rate=4&dir=0&play=1'],
    ['22i c2 frieze scrolls r=4', darkPx, 'k=22i&chart=plane&print=scrolls&marks=0&tc=c2.1.0.0&rate=4&dir=0&play=1'],
    ['442 c2 clocks r=16', darkPx, 'k=442&print=clocks&marks=0&tc=c2.1.0&rate=16&dir=270&play=1'],
    ['442 c2 pinwheels r=4', darkPx, 'k=442&print=pinwheels&marks=0&tc=c2.1.0&rate=4&dir=270&play=1'],
  ];
  const badSweep = [];
  const saidSweep = [];
  for (const [label, devOpts, hash] of sweepCases) {
    const { ctx, page: P } = await openBare(devOpts, hash);
    await waitFrames(P, 20);
    await P.waitForTimeout(1400);
    const m = await measureCanvasEdges(P);
    saidSweep.push(`${label}: anom=${m.anomCount}, worst=${m.worst.edge} ${m.worst.excessCssPx}px`);
    if (m.anomCount > 0 || m.worst.detected) {
      badSweep.push(`${label}: anom=${m.anomCount} worst=${m.worst.edge}(flip=${m.worst.flipCssPx}px, mid=${m.worst.midFlipCssPx}px, excess=${m.worst.excessCssPx}px, share=${m.worst.flipShare})`);
    }
    await ctx.close();
  }
  ok(badSweep.length === 0, 'coloured wallpapers (2222, *442, o c3), coloured frieze (22i), Clocks, and Pinwheels keep true colours at every edge under blurred Play', badSweep.length ? badSweep.join('; ') : `(${saidSweep.join('; ')})`);

  // 3. Hand drag/flick coast with Play off on 442 tc=c2.1.0 Scrolls
  {
    const { ctx, page: P } = await openBare(darkPx, 'k=442&print=scrolls&marks=0&tc=c2.1.0&v=26.9040046_-0.7071068_0&eye=0.246_0.224_1_0.252&play=0');
    await waitFrames(P, 8);
    const box = await P.locator('.chain-gl').boundingBox();
    const cx = box.x + box.width * 0.5, cy = box.y + box.height * 0.35;
    await P.mouse.move(cx, cy);
    await P.mouse.down();
    for (let i = 1; i <= 6; i++) {
      await P.mouse.move(cx, cy + i * 38);
      await P.waitForTimeout(14);
    }
    await P.mouse.up();
    await waitFrames(P, 6);
    const m = await measureCanvasEdges(P);
    await ctx.close();
    ok(m.anomCount === 0 && !m.worst.detected, 'a brisk hand flick with Play off on 442 tc=c2.1.0 Scrolls keeps true colours along every edge during coast blur', `anom=${m.anomCount}, worst=${m.worst.edge}(flip=${m.worst.flipCssPx}px, mid=${m.worst.midFlipCssPx}px, excess=${m.worst.excessCssPx}px)`);
  }

  ok(errors.length === err0, 'no error on the page through the plane-sublattice edge checks', errors.slice(err0, err0 + 3).join(' | '));
}, 10);

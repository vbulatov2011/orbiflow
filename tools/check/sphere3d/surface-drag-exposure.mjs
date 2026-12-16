import { contextOf, pick } from '../../lib/devices.mjs';
import { section, openBare, rest, ok } from '../harness.mjs';

// A synthetic exposure has an explicit starting quaternion. A real drag has
// to recover it from the previous frame, then keep it through every sample.
section('Surface drag follows the full camera arc on printed and ordinary figures', async () => {
  const views = [
    ['o', 'k=o&e=1.41421_0&sv=torus&eye=0.962_-1.174_1_2.701&unf=0', 'torus'],
    ['oo', 'k=oo&p=aAc.cbB&c=2_0_1_o0/2_0_2_o1/3.6_0_0&sv=double&eye=2.592_-0.557_1_2.757', 'double'],
    ['**', 'k=**&e=2&sv=cylinder', 'cylinder'],
    ['3333', 'k=3333&p=01a.a23&c=2.63392_0_0'],
  ];
  for (const [sig, hash, model] of views) {
    const { ctx, page } = await openBare(contextOf(pick(sig === '**' ? 'pixel-10' : 'laptop')[0]), hash + '&tab=surface&print=jets');
    try {
      await page.waitForFunction(() => !!window.orbiflow?.stage?.pose);
      await rest(page);
      const result = await page.evaluate(() => {
        const S = window.orbiflow.stage, c = S.canvas, box = c.getBoundingClientRect();
        // Read all poses in one task so the fluid and ink stay at the same time.
        const crop = document.createElement('canvas');
        crop.width = Math.round(box.width / 2);
        crop.height = Math.round(box.height / 2);
        const ctx = crop.getContext('2d', { willReadFrequently: true });
        function grab() {
          ctx.fillStyle = '#131317';
          ctx.fillRect(0, 0, crop.width, crop.height);
          ctx.drawImage(c, 0, 0, crop.width, crop.height);
          return ctx.getImageData(0, 0, crop.width, crop.height).data;
        }
        const A = { ...S.view };
        S.setMotion({ moments: 6, shutter: 1 });
        S.expose(A);
        const pointer = (type, dx, dy) => c.dispatchEvent(new PointerEvent(type, {
          pointerId: 81, pointerType: 'mouse', isPrimary: true, bubbles: true,
          buttons: type === 'pointerup' ? 0 : 1, button: 0,
          clientX: box.left + box.width / 2 + dx, clientY: box.top + box.height / 2 + dy,
        }));
        pointer('pointerdown', 0, 0);
        pointer('pointermove', 49, 63);
        S.render(performance.now() + 17, { stepSec: 1/60, openSec: 1/60, taps: 12 });
        const B = { ...S.view }, info = S.blurInfo(), live = grab();
        pointer('pointerup', 49, 63);
        S.expose(B, A);
        const explicit = grab();
        // An independent reference of 24 sharp pictures along the same path.
        const N = 24, truth = new Float32Array(live.length);
        for (let i = 0; i < N; ++i) {
          S.expose(S.viewBetween(A, B, (i + 0.5) / N));
          const sample = grab();
          for (let j = 0; j < sample.length; ++j) truth[j] += sample[j] / N;
        }
        S.expose(A);
        let diff = 0, error = 0, n = 0;
        for (let j = 0; j < live.length; j += 4) {
          if (Math.max(Math.abs(truth[j] - 19), Math.abs(truth[j+1] - 19), Math.abs(truth[j+2] - 23)) <= 3) continue;
          for (let i = j; i < j + 3; ++i) {
            diff += Math.abs(live[i] - explicit[i]);
            error += Math.abs(live[i] - truth[i]);
            n++;
          }
        }
        return { model: S.pose.model, n, diff: diff/n, error: error/n, info };
      });
      const { moments, taps, samples, steps } = result.info;
      ok((!model || result.model === model) && result.n > 5000 && moments >= 4 && steps === 1 &&
          taps >= 8 && samples === moments * taps && result.diff < 0.5 && result.error < 3,
        sig + ' follows the same path under a drag and explicit exposure',
        JSON.stringify(result));
    } finally { await ctx.close(); }
  }
}, 8);

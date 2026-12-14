import { contextOf, pick as pickDevices } from '../../lib/devices.mjs';
import { section, errors, ok, waitFrames, baseFor, open, rest } from '../harness.mjs';

section('his note of Fri 11 Dec 2026, 20:44 ("add the very last point, which fills in the jagged edge completely ... fills like a bleed circle"): the pattern of a closed tile ends with one step more, out to the rim, and the picture is then a whole disc', async () => {
  const err0 = errors.length;
  const ipad = { ...contextOf(pickDevices('ipad-chrome')[0]), colorScheme: 'light' };
  // By the picture. The Unfold view says where a point of the pattern, whose disc has the radius 1, stands on the
  // screen (probe); of 360 places
  // on a circle a little inside the disc's, how many show the ground behind the sheet and not the sheet.
  const ringOf = async (P, frac) => {
    const pts = await P.evaluate((frac) => {
      const U = window.orbiflow.unfold, out = [];
      for (let k = 0; k < 360; k++) {
        const a = ((k + 0.5) * Math.PI) / 180, s = U.probe([frac * Math.cos(a), frac * Math.sin(a), 0]).screen;
        out.push(s && s[2] ? [s[0], s[1]] : null);
      }
      return out;
    }, frac);
    const shot = await P.locator('#unfc').screenshot();
    return P.evaluate(async ([b64, pts]) => {
      const img = new Image(); img.src = 'data:image/png;base64,' + b64; await img.decode();
      const W = img.width, H = img.height, o = document.createElement('canvas'); o.width = W; o.height = H;
      const g = o.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0);
      const d = g.getImageData(0, 0, W, H).data, box = document.getElementById('unfc').getBoundingClientRect(), k = W / box.width;
      const at = (x, y) => { const i = 4 * (Math.max(0, Math.min(H - 1, Math.round(y * k))) * W + Math.max(0, Math.min(W - 1, Math.round(x * k)))); return [d[i], d[i + 1], d[i + 2]]; };
      const ground = at(6, 6), far = (c) => Math.abs(c[0] - ground[0]) + Math.abs(c[1] - ground[1]) + Math.abs(c[2] - ground[2]);
      let bare = 0, seen = 0;
      for (const p of pts) { if (!p) continue; seen++; if (far(at(p[0], p[1])) < 24) bare++; }
      return { bare, seen, ground };
    }, [shot.toString('base64'), pts]);
  };
  // (the list: his own surface, ∗642, with the print he had on it; the smallest triangles; cone points alone; a
  // cone point with mirrors; six corners. And two whose pattern has an end of its own, which have no such step)
  const rows = [], said = [];
  const { ctx: xc, page: P } = await open(ipad, 'k=*642&tab=surface&print=pebbles&marks=0', true, true);
  for (const [sig, extra] of [['*642', '&print=pebbles&marks=0'], ['*237', ''], ['2223', ''], ['2*32', ''], ['222222', '']]) {
    await P.goto(baseFor() + '#k=' + encodeURIComponent(sig) + '&tab=surface&theme=light' + extra); await P.reload();
    await P.waitForFunction(() => window.orbiflow && window.orbiflow.state && window.orbiflow.state().sig, null, { timeout: 30000 }).catch(() => null);
    await rest(P); await P.evaluate(() => window.orbiflow.theme('light'));
    await P.evaluate(() => window.orbiflow.unfold.open(0));
    await P.waitForFunction(() => window.orbiflow.unfold.state().open && window.orbiflow.unfold.state().drawn, null, { timeout: 60000 }).catch(() => null);
    const u0 = await P.evaluate(() => { const s = window.orbiflow.unfold.state(); return { a: s.a, ticks: s.ticks.map((t) => t.at) }; });
    // the stop before the last: every copy is laid, the end of the pattern is jagged
    const stop = u0.ticks.filter((t) => t < 1 - 1e-6).pop();
    await P.evaluate((j) => window.orbiflow.unfold.to(j), stop); await waitFrames(P, 6); await P.waitForTimeout(500);
    const before = await ringOf(P, 0.992), w0 = await P.evaluate(() => window.orbiflow.unfold.state());
    // half-way through the step the words say what it is
    await P.evaluate((j) => window.orbiflow.unfold.to(j), (stop + 1) / 2); await waitFrames(P, 6); await P.waitForTimeout(300);
    const words = await P.evaluate(() => window.orbiflow.unfold.state().words);
    await P.evaluate(() => window.orbiflow.unfold.to(1)); await waitFrames(P, 6); await P.waitForTimeout(500);
    const after = await ringOf(P, 0.992), w1 = await P.evaluate(() => window.orbiflow.unfold.state());
    said.push(`${sig} ${before.bare}, ${after.bare} of ${after.seen}`);
    if (!(before.seen >= 340 && after.seen >= 340 && before.bare >= 60 && after.bare === 0 && w0.shown === w0.copies && w1.shown === w1.copies && /out to the rim/i.test(words) && stop > u0.a && stop < 0.99)) {
      rows.push(`${sig}: of ${after.seen} places at 0.992 of the disc's radius ${before.bare} showed the ground at the stop before the last (${stop.toFixed(3)}, ${w0.shown} of ${w0.copies} copies) and ${after.bare} at the end; the words in the step "${words}"`);
    }
  }
  ok(rows.length === 0 && said.length === 5, 'the pattern of a closed tile ends as a whole disc: at the stop before the last, with every copy laid, the ground shows through the jagged end of the pattern just inside the disc\'s circle; at the end it shows nowhere there, and the step between says "out to the rim": on ∗642 with the pebbles, where he spoke, and on ∗237, 2223, 2∗32 and 222222',
    rows.length ? rows.join('; ') : `(places of 360 that showed the ground, before and after: ${said.join('; ')})`);
  // a tile with handles, and one that reaches the rim: their patterns end as they did (no such step, no such words)
  const none = [];
  for (const sig of ['oo', '23i']) {
    await P.goto(baseFor() + '#k=' + sig + '&tab=surface&theme=light'); await P.reload();
    await P.waitForFunction(() => window.orbiflow && window.orbiflow.state && window.orbiflow.state().sig, null, { timeout: 30000 }).catch(() => null);
    await rest(P); await P.evaluate(() => window.orbiflow.theme('light'));
    await P.evaluate(() => window.orbiflow.unfold.open(0));
    await P.waitForFunction(() => window.orbiflow.unfold.state().open && window.orbiflow.unfold.state().drawn, null, { timeout: 60000 }).catch(() => null);
    const heard = [];
    for (let k = 0; k <= 12; k++) { await P.evaluate((j) => window.orbiflow.unfold.to(j), 0.9 + (0.1 * k) / 12); await waitFrames(P, 2); heard.push(await P.evaluate(() => window.orbiflow.unfold.state().words)); }
    if (heard.some((w) => /rim/i.test(w))) none.push(`${sig}: "${heard.find((w) => /rim/i.test(w))}"`);
  }
  ok(none.length === 0, 'a tile with handles (oo) and one that reaches the rim (23∞) have no such step: their patterns end as they did', none.join('; '));
  await xc.close();
  ok(errors.length === err0, 'no error was logged', errors.slice(err0, err0 + 3).join(' | '));
}, 5);

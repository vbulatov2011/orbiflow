import { section, ok, open, rest } from '../harness.mjs';

// ---- the marks on the 3D figure have the figure's shutter (his note of Sun 6 Dec 2026, 07:03)
section('his note of Sun 6 Dec 2026, 07:03: on a turn of the 3D figure its marks are smeared as the figure is, not set down as sharp copies', async () => {
  for (const [sig, extra] of [['2222', ''], ['237', '']]) {
    const { ctx, page: R } = await open({ viewport: { width: 1000, height: 800 } }, 'k=' + sig + '&tab=surface' + extra, true, true);
    await rest(R);
    const r = await R.evaluate(() => {
      const S = window.orbiflow.stage, A = { ...S.view }, B = { ...A, az: A.az + 0.5 }, tiny = { ...A, az: A.az + 0.0006 };
      const els = () => [...document.getElementById('labels3').children].filter((e) => e.style.visibility !== 'hidden');
      const at = () => els().map((e) => { const b = e.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2, w: b.width, h: b.height, o: +e.style.opacity, plain: !/scaleX/.test(e.style.transform), tr: e.style.transition }; });
      S.expose(A); const a = at();
      S.expose(B); const b = at(), sharpInfo = S.markInfo();
      S.expose(B, A); const sm = at(), info = S.markInfo(), blur = S.blurInfo().blurActive;
      S.expose(tiny, A); const slow = at(), slowInfo = S.markInfo();
      S.expose(A); const back = at();
      return { a, b, sm, info, sharpInfo, blur, slow, slowInfo, back };
    });
    const n = r.a.length, ways = r.a.map((p, i) => Math.hypot(r.b[i].x - p.x, r.b[i].y - p.y)), longest = Math.max(...ways);
    const sharpOk = n >= 3 && r.b.length === n && r.b.every((m) => m.plain && m.w < 20 && m.h < 20) && r.sharpInfo.smeared === 0;
    const backOk = r.back.length === n && r.back.every((m, i) => m.plain && m.tr === '' && Math.abs(m.x - r.a[i].x) < 0.6 && Math.abs(m.y - r.a[i].y) < 0.6 && Math.abs(m.o - r.a[i].o) < 0.01);
    if (extra) {
      ok(sharpOk && !r.blur && r.info.smeared === 0 && r.sm.every((m) => m.plain) && backOk, `${sig}, the shutter turned off in the address: no mark is smeared, as nothing of the figure is`, `(${n} marks)`);
    } else {
      // (a smeared mark: about the middle of its way, longer by the way along it, fainter by as much as it is longer)
      const mid = r.sm.map((m, i) => Math.hypot(m.x - (r.a[i].x + r.b[i].x) / 2, m.y - (r.a[i].y + r.b[i].y) / 2));
      const grown = r.sm.map((m, i) => Math.hypot(m.w, m.h) - Math.hypot(r.b[i].w, r.b[i].h));
      const faint = r.sm.map((m, i) => m.o / r.b[i].o), want = ways.map((w) => Math.max(r.info.faintest, 1 / (1 + w / r.info.size)));
      ok(sharpOk && r.blur && r.info.smeared === ways.filter((w) => w >= r.info.min).length && r.info.smeared >= 2 && longest > 20 && Math.abs(r.info.longest - longest) < 1.5
        && r.sm.every((m, i) => (ways[i] < r.info.min + 0.5 ? ways[i] >= r.info.min || m.plain : !m.plain && mid[i] < 1.5 && grown[i] > 0.5 * ways[i] && grown[i] < 1.5 * ways[i] + 3 && Math.abs(faint[i] - want[i]) < 0.02)),
        `${sig}: in the exposure of a fast turn every mark is drawn over the way it went while the shutter was open (about the way's middle, longer by the way, fainter by as much as it is longer); in a sharp frame it is as it was`,
        `(${n} marks; ways ${ways.map((w) => w.toFixed(1)).join(', ')} px; off the middle by ${Math.max(...mid).toFixed(2)} px at the most; longer by ${grown.map((g) => g.toFixed(1)).join(', ')}; ${faint.map((f) => f.toFixed(2)).join(', ')} as strong)`);
      ok(r.slowInfo.smeared === 0 && r.slow.every((m) => m.plain) && backOk, `${sig}: a mark that goes less than ${r.info.min} px is not smeared, and when the turn stops every mark is sharp where it was, as strong as it was`, `(${r.slowInfo.longest.toFixed(2)} px)`);
    }
    await ctx.close();
  }
}, 8);

import { section, ok, waitFrames, settled, open, state } from '../harness.mjs';

section('his two reports of Mon 30 Nov 2026, each with its address, on oo33 with the chainmail', async () => {
  const FIRST = 'k=oo33&p=bBc.0ad.cde.e1A&c=2_0.264_1_o0/2_0_2_o1/3.6_0.13428_0/2.17_-0.218_3/7.10763_-0.22626_0&print=chain&a=1.703_-1.8401_-0.1832_0.5611_0_0&v=2_2.9458910147_1.0816600607_3.0690270852&eye=0.008_-0.115_1&g=A1bBd-x-nfs2xrrfe9at000r0011rinzr02ejmgpuqxfr7eo3prph.da0-0-zzzi00r0062y74gpzy9dqjn4xhw_a6swb000dv6m';
  const SECOND = 'k=oo33&p=0ac.B1d.dce.beA&c=2_-0.09159_1_o0/2_0.307_2_o1/7.38466_0.5_3/7.38466_-0.054_4/7.1315_-0.402_5&print=chain&a=1.703_-2.4858_-0.1832_0_0_-0.1832&v=2_0_0_-0.3288656644&eye=0.105_0.245_1&g=cde-x-rnco4prjef6ee1nquffvp19jqv3.ca0-0-zzzi00r0062y74hpzy9dqjn4xhx.d1B-0-zzzi00r009ug2pryuy6a7qxaqx1.eAb-0-zzzi00r008k42borrt8k4kktrx0_awpbbwpbc3jvd3jvexq4';
  /** Move one slider of a card step by step; for every step, what part of the Pattern pane's pixels changed. */
  const steps = (pg, card, row, from, to, n) => pg.evaluate(([card, row, from, to, n]) => {
    const el = document.querySelectorAll('.card')[card].querySelectorAll('input[type=range]')[row], out = [];
    const put = (v) => { el.value = String(v); el.dispatchEvent(new Event('input', { bubbles: true })); return window.orbiflow.shot().data; };
    let prev = put(from).slice();
    for (let i = 1; i <= n; i++) { const d = put(from + ((to - from) * i) / n); let c = 0; for (let j = 0; j < d.length; j += 4) if (Math.abs(prev[j] - d[j]) + Math.abs(prev[j + 1] - d[j + 1]) + Math.abs(prev[j + 2] - d[j + 2]) > 40) c++; out.push(c / (d.length / 4)); prev = d.slice(); }
    // (and the same value once more: nothing may change)
    const again = put(to); let c = 0; for (let j = 0; j < again.length; j += 4) if (Math.abs(prev[j] - again[j]) + Math.abs(prev[j + 1] - again[j + 1]) + Math.abs(prev[j + 2] - again[j + 2]) > 40) c++;
    el.dispatchEvent(new Event('change', { bubbles: true }));
    return { out, still: c };
  }, [card, row, from, to, n]);
  const even = (r) => { const s = r.out.slice().sort((a, b) => a - b), med = s[Math.floor(s.length / 2)], top = s[s.length - 1]; return { med, top, ok: r.still === 0 && med > 0 && top < 2.2 * med + 0.002 && top < 0.15, say: `(a step changes ${(100 * med).toFixed(2)} % of the pane, ${(100 * top).toFixed(2)} % at most)` }; };
  const reach = (pg) => pg.evaluate(() => (window.orbiflow.collar() || []).map((c) => (c ? c.reach : 9)));
  const F1 = (await open({ viewport: { width: 1440, height: 1000 } }, FIRST)).page;
  await waitFrames(F1, 2);
  const r1 = await reach(F1);
  ok((await state(F1)).print === 'chain' && r1.length === 6 && Math.max(...r1) < 2.6, 'his first state: no collar stands farther than 2.6 off its feature (the collar of o2- stood 4.5 off, across the whole disc)', `(${r1.map((x) => x.toFixed(2)).join(' ')})`);
  let ev = even(await steps(F1, 2, 1, 0.24, 0.29, 50));
  ok(ev.ok, 'the Twist of its cut 3 from 0.24 to 0.29, a thousandth at a time: every step moves the picture a little, and none more than the others', ev.say);
  ev = even(await steps(F1, 2, 0, 2.17, 2.6, 43));
  ok(ev.ok, 'and so does every hundredth of its Length', ev.say);
  // card 2 is the waist of the second handle, at the rim of the picture: its sliders showed nothing
  const waist2 = (await state(F1)).cuts[1].id, offBefore = await F1.evaluate((id) => { let best = 9; for (const l of window.orbiflow.scene().lines) if (String(l.c) === String(id)) best = Math.min(best, Math.asinh(Math.abs(l.n[2]))); return best; }, waist2);
  const rimWas = (await F1.textContent('#status')) || '';
  await F1.evaluate((id) => { const el = document.getElementById('tw' + id); el.value = '0.01'; el.dispatchEvent(new Event('input', { bubbles: true })); }, waist2);
  await F1.waitForTimeout(80);
  const going = (await state(F1)).gliding;
  await settled(F1);
  const offAfter = await F1.evaluate((id) => { let best = 9; for (const l of window.orbiflow.scene().lines) if (String(l.c) === String(id)) best = Math.min(best, Math.asinh(Math.abs(l.n[2]))); return best; }, waist2);
  const saidRim = (await F1.textContent('#status')) || '', litRim = await F1.evaluate((id) => { const k = document.querySelector(`.card[data-cut="${id}"] .show`); return !!k && k.dataset.far === '1'; }, waist2);
  ok(offBefore > 1.5 && going === null && offAfter > 1.5 && saidRim === rimWas && !/at the rim|target/i.test(saidRim) && litRim, 'the Twist of its card 2 (a handle\'s waist at the rim of the picture) is moved: the picture stays where it is, the target on its card is lit, and nothing is said (it slid there by itself, and said so, until his notes of Fri 11 Dec 2026, 21:59 and 22:00)', `(its line passed ${offBefore.toFixed(2)} from the centre, and passes ${offAfter.toFixed(3)}; "${saidRim.slice(0, 70)}"; lit ${litRim})`);
  // (the target on its card, as the page's own word for it: the picture slides to the waist)
  await F1.evaluate((id) => window.orbiflow.show(id), waist2);
  await F1.waitForFunction(() => window.orbiflow.state().gliding != null, null, { timeout: 3000 }).catch(() => null);
  await F1.waitForFunction(() => window.orbiflow.state().gliding == null, null, { timeout: 8000 }).catch(() => null);
  await settled(F1);
  const offThere = await F1.evaluate((id) => { let best = 9; for (const l of window.orbiflow.scene().lines) if (String(l.c) === String(id)) best = Math.min(best, Math.asinh(Math.abs(l.n[2]))); return best; }, waist2);
  ok(offThere < 0.05, 'the target on its card brings that waist to the middle of the pattern', `(its line passes ${offThere.toFixed(3)} from the centre)`);
  ev = even(await steps(F1, 1, 1, 0.01, 0.06, 25));
  ok(ev.ok && ev.med > 0.002, 'and there its Twist shows: the collars of the handle\'s two ends slide past each other, evenly', ev.say);
  await F1.context().close();
  const F2 = (await open({ viewport: { width: 1440, height: 1000 } }, SECOND)).page;
  await waitFrames(F2, 2);
  const r2 = await reach(F2);
  ok(r2.length === 6 && Math.max(...r2) < 2.6, 'his second state: no collar stands farther than 2.6 off its feature either (golden ribbons ran straight through the middle)', `(${r2.map((x) => x.toFixed(2)).join(' ')})`);
  ev = even(await steps(F2, 2, 1, 0.5, 0.45, 50));
  ok(ev.ok, 'the Twist of its cut 3, a thousandth at a time: even steps', ev.say);
  ev = even(await steps(F2, 3, 1, -0.054, 0, 27));
  ok(ev.ok, 'the Twist of its cut 4: even steps', ev.say);
  // a cut made 7.38 long: its Length slider reaches that far, and the engine snapped it to 7 at the first touch
  ev = even(await steps(F2, 2, 0, 7.38, 7.2, 18));
  const len3 = (await state(F2)).cuts[2].len;
  ok(ev.ok && Math.abs(len3 - 7.2) < 0.006 && (await F2.locator('.card').nth(2).locator('output').first().textContent()) === '7.20', 'its cut 3 is 7.38 long: the Length slider takes it down a hundredth at a time (it snapped to 7.00 at the first touch)', ev.say);
  // Every slider of that state from one end of its run to the other. (With the Length of its card 5 near 1, three
  // cuts 7 long round a short one, the walk of a feature's neighbours did not end: the page would have stopped there.)
  const full = await F2.evaluate(() => {
    const out = [];
    for (const card of document.querySelectorAll('.card')) for (const el of card.querySelectorAll('input[type=range]')) {
      const lo = Number(el.min), hi = Number(el.max), v0 = Number(el.value);
      let worst = 0;
      for (let i = 0; i <= 24; i++) { el.value = String(hi + ((lo - hi) * i) / 24); const t = performance.now(); el.dispatchEvent(new Event('input', { bubbles: true })); window.orbiflow.shot(); worst = Math.max(worst, performance.now() - t); }
      el.value = String(v0); el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true }));
      out.push(worst);
    }
    const c = window.orbiflow.collar() || [];
    return { out, reach: c.map((p) => (p ? p.reach : 9)), finite: window.orbiflow.model().st.view.every(Number.isFinite) };
  });
  ok(full.out.length === 10 && Math.max(...full.out) < 1500 && full.finite && Math.max(...full.reach) < 3.4, 'every slider of that state dragged from one end of its run to the other and back: the page keeps up, and the collars are as they were', `(the slowest step, drawn and read back: ${Math.max(...full.out).toFixed(0)} ms)`);
  await F2.context().close();
}, 14);

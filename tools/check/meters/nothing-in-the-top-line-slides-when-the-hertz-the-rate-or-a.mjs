import { section, errors, ok, waitFrames, open, rest } from '../harness.mjs';

// ---- the top line keeps its places (his note of Sun 6 Dec 2026, 15:54: "the top line which gives the hertz and
// frames per second, um, I don't want it to jerk when it switches from sixty to one hundred and twenty hertz, so pad
// it properly so that they don't slide around. And also the quality, maybe, uh, shorten the quality indicator. Right
// now it says high, low, medium quality, and just writes it out in words"). The rate and the Hertz each stand in a
// slot three digits wide, set to its right; the level of detail is two letters. And his note of that day, 18:29:
// "The top bar, which has skips, pops, and soft, uh, add padding so that it's not jumping around. Uh, I don't want
// like, uh, if the skips increases, I don't want this to affect the text after. So pre-allocate some space, uh, for
// this stuff": the counts of skips and of pops have slots of three digits too. The line is painted as it would
// stand with other numbers in it (fn.sync.paintAs), and its ink is read column by column.
section('his notes of Sun 6 Dec 2026, 15:54 and 18:29: nothing in the top line slides when the Hertz, the rate or a count changes its length, and the quality is two letters', async () => {
  const err0 = errors.length;
  const { ctx, page: P } = await open({ viewport: { width: 1280, height: 860 } }, 'k=3333', true, true);
  await rest(P);
  const BASE = { fps: '60', fpsTone: 'ink', hz: '60', hzTone: 'muted', skips: '2 skips', skipTone: 'muted', screens: '', pops: '0 pops', popTone: 'muted', grade: 'sharp', gradeTone: 'muted', quality: 'high', qualityTone: 'muted', sm: { dot: 'ok', solid: true, ring: false } };
  /**
   * The line painted as it stands with 60 fps, 60 Hz, 2 skips, 0 pops, sharp, HQ, and then with other parts in it, in
   * one breath, before the page paints it again: where the two differ (the first and the last column, in px of the
   * page; null: nowhere), where each one's ink stands, and how the second was set. In one breath, because the browser
   * has two ways of drawing a small canvas, takes to the other after the first reads, and the two do not agree to
   * the last shade of a letter's edge: a column counts as different where a pixel differs by more than such a shade.
   */
  const pair = (as) => P.evaluate(([base, as]) => {
    const c = document.getElementById('fps-c'), x = c.getContext('2d'), k = c.width / c.getBoundingClientRect().width;
    const grab = (parts) => { const fit = window.orbiflow.sync.paintAs(parts); return { fit, d: x.getImageData(0, 0, c.width, c.height).data }; };
    const A = grab(base), B = grab({ ...base, ...as });
    const ink = (d) => { const s = []; for (let i = 0; i < c.width; i++) { let any = false; for (let j = 0; j < c.height && !any; j++) if (d[4 * (j * c.width + i) + 3] > 40) any = true; s.push(any ? '1' : '0'); } return s.join(''); };
    let lo = -1, hi = -1;
    for (let i = 0; i < c.width; i++) {
      let far = 0;
      for (let j = 0; j < c.height; j++) { const q = 4 * (j * c.width + i); for (let t = 0; t < 4; t++) far = Math.max(far, Math.abs(A.d[q + t] - B.d[q + t])); }
      if (far > 48) { if (lo < 0) lo = i; hi = i; }
    }
    const i0 = ink(A.d), i1 = ink(B.d);
    return { k, fit0: A.fit, fit: B.fit, diff: lo < 0 ? null : [lo / k, hi / k], ink0: i0, ink: i1, end0: i0.lastIndexOf('1') / k, end: i1.lastIndexOf('1') / k, inked0: (i0.split('1').length - 1) / k };
  }, [BASE, as]);
  const says = (s) => (s ? `${s[0].toFixed(1)} to ${s[1].toFixed(1)} px` : 'nowhere');
  const wide = (s) => (s ? s[1] - s[0] : 0);
  const stays = (p) => Math.abs(p.end - p.end0) < 0.01;
  /** Where ink begins at or after a place, in px of the page. */
  const inkFrom = (ink, k, from) => { for (let i = Math.max(0, Math.round(from * k)); i < ink.length; i++) if (ink[i] === '1') return i / k; return -1; };

  await pair({}); await pair({});      // (the first reads, after which the browser draws the canvas its other way)
  const twice = await pair({});
  ok(twice.diff === null && twice.fit0.px === 11 && twice.fit0.showGrade && twice.fit0.slots === true && twice.inked0 > 120, 'painted twice with the same parts, the line is the same: all of it, at its full size, the counts in their slots', `(they differ ${says(twice.diff)}; ${twice.inked0.toFixed(0)} px of ink, to ${twice.end0.toFixed(1)} px)`);
  const hz = await pair({ hz: '120' });
  ok(!!hz.diff && wide(hz.diff) < 22 && stays(hz) && hz.end0 - hz.diff[1] > 100,
    'the line painted with 60 Hz and with 120 Hz differs only where the number stands, in a slot three digits wide: the word Hz and all that stands after it, the skips, the pops, the sharpness and the quality, are where they were to the pixel ("I don\'t want it to jerk when it switches from sixty to one hundred and twenty hertz")',
    `(the two differ from ${says(hz.diff)}; the line's ink ends at ${hz.end0.toFixed(1)} and at ${hz.end.toFixed(1)} px)`);
  const f120 = await pair({ fps: '120' }), f9 = await pair({ fps: '9.5' }), f57 = await pair({ fps: '57' });
  ok([f120, f9, f57].every((p) => !!p.diff && wide(p.diff) < 22 && !!hz.diff && p.diff[1] < hz.diff[0] && stays(p)),
    'and so with the rate: 120, 9.5 or 57 frames a second in place of 60 change the line only in the rate\'s own slot, before the Hertz', `(120: ${says(f120.diff)}; 9.5: ${says(f9.diff)}; 57: ${says(f57.diff)})`);
  {
    // (a number stands at the right of its slot, as figures in a column do: 60 begins one figure later than 120)
    const slot = f120.diff ? f120.diff[0] : 0, at120 = inkFrom(f120.ink, f120.k, slot), at60 = inkFrom(f120.ink0, f120.k, slot);
    const hzSlot = hz.diff ? hz.diff[0] : 0, hz120 = inkFrom(hz.ink, hz.k, hzSlot), hz60 = inkFrom(hz.ink0, hz.k, hzSlot);
    ok(!!f120.diff && !!hz.diff && at60 - at120 > 4 && at60 - at120 < 9 && hz60 - hz120 > 4 && hz60 - hz120 < 9,
      'a number stands at the right of its slot: 60 begins one figure later than 120 does, in the rate and in the Hertz, so the two end at one place beside their words', `(the rate: 120 from ${at120.toFixed(1)} px, 60 from ${at60.toFixed(1)}; the Hertz: 120 from ${hz120.toFixed(1)}, 60 from ${hz60.toFixed(1)})`);
  }
  const k1 = await pair({ skips: '1 skip' }), p1 = await pair({ pops: '1 pop' });
  ok(!!k1.diff && !!p1.diff && stays(k1) && stays(p1) && k1.end0 - k1.diff[1] > 80 && p1.end0 - p1.diff[1] > 40 && p1.diff[0] > k1.diff[1],
    'one skip in place of two, one pop in place of none: a count of one takes the room of its plural, and what stands after it does not move', `("1 skip": ${says(k1.diff)}; "1 pop": ${says(p1.diff)}; the ink ends at ${k1.end.toFixed(1)} and ${p1.end.toFixed(1)} px, as it did)`);
  const gS = await pair({ grade: 'soft' }), gB = await pair({ grade: 'blurry' });
  ok(!!gS.diff && !!gB.diff && !!p1.diff && stays(gS) && stays(gB) && gS.end0 - gS.diff[1] > 12 && gB.end0 - gB.diff[1] > 12 && gS.diff[0] > p1.diff[1] && gB.diff[0] > p1.diff[1],
    'sharp, soft or blurry: the word has the room of the widest of the three, so the quality after it stays where it is', `(soft: ${says(gS.diff)}; blurry: ${says(gB.diff)}; the ink ends at ${gS.end.toFixed(1)} and ${gB.end.toFixed(1)} px, as it did)`);
  const qM = await pair({ quality: 'medium' }), qL = await pair({ quality: 'low' });
  ok(!!qM.diff && !!qL.diff && !!gB.diff && wide(qM.diff) < 15 && wide(qL.diff) < 15 && qM.diff[0] > gB.diff[1] && qL.diff[0] > gB.diff[1] && Math.abs(qM.end - qM.end0) < 1.5 && Math.abs(qL.end - qL.end0) < 1.5,
    'the quality is two letters at the end of the line, HQ, MQ or LQ ("shorten the quality indicator. Right now it says high, low, medium quality, and just writes it out in words"): the three are as wide as each other', `(MQ: ${says(qM.diff)}; LQ: ${says(qL.diff)}; the line ends at ${qM.end.toFixed(1)} px)`);
  // (the counts: a slot three digits wide for each, the number at its right and its word after it)
  const k9 = await pair({ skips: '9 skips' }), k10 = await pair({ skips: '10 skips' }), k100 = await pair({ skips: '100 skips' }), k999 = await pair({ skips: '999 skips' });
  const p10 = await pair({ pops: '10 pops' }), p999 = await pair({ pops: '999 pops' });
  const grown = [k9, k10, k100, k999, p10, p999];
  ok(grown.every((p) => !!p.diff && stays(p) && p.fit.slots === true && p.fit.px === 11) && !!k999.diff && !!p10.diff && k999.diff[1] < p10.diff[0] && wide(k999.diff) < 22 && wide(p999.diff) < 22
    && k10.diff[0] < k9.diff[0] - 4 && k100.diff[0] < k10.diff[0] - 4 && Math.abs(k9.diff[1] - k999.diff[1]) < 1.5 && p999.end0 - p999.diff[1] > 60,
    'a count that grows moves nothing that stands after it ("if the skips increases, I don\'t want this to affect the text after. So pre-allocate some space"): with 9, 10, 100 and 999 skips, and with 10 and 999 pops, the line differs only in the count\'s own slot, three digits wide; the number grows toward the left, and its word and all the rest stay to the pixel',
    `(skips: 9 at ${says(k9.diff)}, 10 at ${says(k10.diff)}, 100 at ${says(k100.diff)}, 999 at ${says(k999.diff)}; pops: 10 at ${says(p10.diff)}, 999 at ${says(p999.diff)}; the ink ends at ${grown.map((p) => p.end.toFixed(1)).join(', ')} px, the plain line's at ${k9.end0.toFixed(1)})`);
  const k1000 = await pair({ skips: '1000 skips' });
  ok(k1000.end - k1000.end0 > 5 && k1000.end - k1000.end0 < 8.5 && k1000.fit.px === 11,
    'past 999 a count takes the room it needs, and only then does what stands after it move, by one figure', `(the ink ends at ${k1000.end0.toFixed(1)} px with 2 skips, at ${k1000.end.toFixed(1)} with 1000)`);
  // what the line reads, and what its note says
  const read = () => P.evaluate(() => { const b = document.getElementById('fps-meter'); b.dispatchEvent(new Event('pointerenter')); return { face: window.orbiflow.sync.get().mark.face, q: window.orbiflow.state().quality, title: b.title }; });
  const seen = [];
  for (const tier of [0, 1, 2]) {
    await P.evaluate((t) => window.orbiflow.perf.tier(t), tier); await waitFrames(P, 3);
    const r = await read(), mark = ['HQ', 'MQ', 'LQ'][tier];
    seen.push(`${r.q}=${(/ · (\S+)$/.exec(r.face) || [])[1]}${new RegExp(`Quality: ${r.q} \\(level ${tier + 1} of 3; .*?\\); the line says ${mark}\\.`).test(r.title) ? '' : ' (the note does not say so)'}`);
  }
  await P.evaluate(() => window.orbiflow.perf.tier('auto')); await waitFrames(P, 3);
  const r0 = await read();
  ok(seen.join(', ') === 'high=HQ, medium=MQ, low=LQ' && !/quality$/.test(r0.face) && !/\b(high|medium|low)\b/.test(r0.face),
    'held at each of the three levels in turn, the line ends in HQ, MQ and LQ, and its note says the level in words and which letters the line has for it; the words high, medium, low and quality are not in the line', `(${seen.join(', ')}; "${r0.face}")`);
  await ctx.close();
  ok(errors.length === err0, 'no error on the page through all of it', errors.slice(err0, err0 + 4).join(' | '));
}, 6);

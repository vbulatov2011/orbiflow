import { contextOf, pick as pickDevices } from '../../lib/devices.mjs';
import { section, errors, ok, waitFrames, openBare, baseFor } from '../harness.mjs';

// His notes of Mon 14 Dec 2026, 10:14:42 and 10:14:59, from the laptop, on ×'s unfolding: first "the place where the
// surface self-intersects, mark it with an X", and a moment later "don't mark it with an X; mark it with a red line so
// I can see a red line indicating where the self-intersection is happening."
//
// The class is every unfolding whose sheet passes through itself: ×, 2×, 3×, 22× and ×× (unfold-cross.js), and the zip
// of × that plays its unfolding (zip-unfold.js). This section reads on the page what the view says it handed to the
// renderer (state().cross), and on ×, in his row's own view, the picture: red where the line is said to be, and none
// at the same place once the sheet is open. A sheet that does not pass through itself has no line at any place.
section('his notes of Mon 14 Dec 2026, 10:14, on ×\'s unfolding ("don\'t mark it with an X; mark it with a red line so I can see a red line indicating where the self-intersection is happening"): where an unfolding sheet passes through itself it carries a red line, on each of the five surfaces whose sheet does and in the zip that plays ×\'s unfolding; a sheet that does not has none', async () => {
  const err0 = errors.length, lap = contextOf(pickDevices('laptop')[0]);
  const { ctx, page: P } = await openBare(lap, 'k=x&print=scrolls&marks=0&v=-0.9228099_-0.2285594_0.257793_0.1724102&tab=surface');
  const us = () => P.evaluate(() => { const s = window.orbiflow.unfold.state(); return { open: s.open, j: s.j, t: s.t, w: s.w, a: s.a, lam: s.lam, solid: s.solid, fold: s.foldType, cross: s.cross, guest: s.guest }; });
  const up = async () => {
    await P.evaluate(() => { window.orbiflow.unfold.open(); });
    await P.waitForFunction(() => { const s = window.orbiflow.unfold.state(); return s.open && s.drawn && s.a > 0; }, null, { timeout: 60000 }).catch(() => null);
    await waitFrames(P, 8);
  };
  // (a place of the way: `lead` x is the share of the first leg, from the figure to the closed sheet; `fold` t is the
  //  fold itself, 1 closed and 0 the flat tile)
  const go = async (leg, x) => {
    await P.evaluate(([leg, x]) => { const u = window.orbiflow.unfold, s = u.state(), first = s.a * s.lam; u.to(leg === 'lead' ? x * first : first + (1 - x) * (s.a - first)); }, [leg, x]);
    await waitFrames(P, 6);
    return us();
  };
  // (the picture's red within r css px of a point of the stage: the line's own red, which nothing else there has)
  const redAt = async (at, r) => {
    const b64 = (await P.locator('#stage3').screenshot()).toString('base64');
    return P.evaluate(async ([b64, at, r]) => {
      const img = new Image(); img.src = 'data:image/png;base64,' + b64; await img.decode();
      const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
      const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0);
      const k = img.width / document.getElementById('stage3').getBoundingClientRect().width, R = Math.ceil(r * k);
      const x0 = Math.max(0, Math.round(at[0] * k) - R), y0 = Math.max(0, Math.round(at[1] * k) - R), w = Math.min(img.width - x0, 2 * R + 1), h = Math.min(img.height - y0, 2 * R + 1);
      if (w <= 0 || h <= 0) return -1;
      const d = g.getImageData(x0, y0, w, h).data;
      let n = 0;
      for (let i = 0; i < d.length; i += 4) if (d[i] > 140 && d[i] - d[i + 1] > 70 && d[i] - d[i + 2] > 70) n++;
      return n / (k * k);
    }, [b64, at, r]);
  };
  // (where the renderer sees a point of the line, in the stage's css px)
  const seen = (p) => P.evaluate((p) => { const s = window.orbiflow.unfold.probe(p).screen, c = document.getElementById('unfc') || document.getElementById('c3'), a = c.getBoundingClientRect(), b = document.getElementById('stage3').getBoundingClientRect(); return s ? [s[0] + a.left - b.left, s[1] + a.top - b.top] : null; }, p);
  const fx = (v) => v.toFixed(3);

  // ---- ×, in his row's view: the figure's seam at rest, one line all the way to where the rim opens, none after
  await up();
  const lead = [], fold = [];
  for (const w of [0, 0.1, 0.2, 0.26, 0.3, 0.45, 0.6, 0.8, 1]) lead.push(await go('lead', w));
  const closed = lead[lead.length - 1];
  const steps = lead.slice(1).map((s, i) => Math.abs(s.cross.length - lead[i].cross.length) / Math.max(s.cross.length, 1e-9));
  ok(lead.every((s) => s.cross.lines === 1 && s.cross.alpha > 0.99) && closed.fold === 'projective' && closed.solid === false, 'on × the sheet carries one red line from the figure, where it is the cross-cap\'s seam, all through the first leg', `(lines ${lead.map((s) => s.cross.lines).join('')}; long ${lead.map((s) => fx(s.cross.length)).join(', ')})`);
  ok(Math.max(...steps.slice(0, 4)) < 0.05, 'the seam hands over to the line found on the sheet with no jump: its length goes on as it was (principle 7)', `(from place to place it changes by ${steps.slice(0, 4).map((d) => (100 * d).toFixed(1)).join(', ')} in a hundred)`);
  for (const t of [0.95, 0.85, 0.75, 0.6, 0.4, 0.1]) fold.push(await go('fold', t));
  ok(fold.slice(0, 3).every((s) => s.cross.lines === 1) && fold.slice(3).every((s) => s.cross.lines === 0), 'through the fold the line is there while the rim\'s two halves pass through each other, and gone once the rim has opened', `(at the fold's 0.95, 0.85, 0.75, 0.6, 0.4, 0.1: ${fold.map((s) => s.cross.lines).join(', ')} lines; long ${fold.map((s) => fx(s.cross.length)).join(', ')})`);
  // (the picture, at 0.85 of the fold: red at the line's middle, and none there once the sheet is open)
  const mid = await go('fold', 0.85), at = mid.cross.at.length >= 2 ? await seen(mid.cross.at[1]) : null;
  const red = at ? await redAt(at, 14) : -1;
  await go('fold', 0.4);
  const bare = at ? await redAt(at, 14) : -1;
  ok(at && red > 40 && bare < 4, 'and it is on the picture: red where the line\'s middle is seen, and none at that place once the sheet is open', `(within 14 px of ${at ? at.map((v) => Math.round(v)).join(', ') : 'nowhere'}: ${Math.round(red)} px² of red at the fold's 0.85, ${Math.round(bare)} at 0.4)`);

  // ---- the other sheets that pass through themselves, and four that do not
  const rows = [];
  for (const sig of ['2x', '3x', '22x', 'xx', '*x', 'ix', 'o', '333']) {
    // These four samples include the handle's first leg, before the rolled sheet opens.
    await P.goto(baseFor() + '#k=' + encodeURIComponent(sig) + '&marks=0&tab=surface' + (sig === 'o' ? '&sv=figure' : '')); await P.reload();
    await P.waitForFunction(() => window.orbiflow && window.orbiflow.state && window.orbiflow.unfold, null, { timeout: 60000 }).catch(() => null);
    await up();
    const a = await go('lead', 0), b = await go('lead', 0.5), c = await go('lead', 1), d = await go('fold', 0.4);
    rows.push({ sig, solid: c.solid, fold: c.fold, n: [a, b, c, d].map((s) => s.cross.lines), long: [a, b, c, d].map((s) => s.cross.length) });
  }
  const row = (sig) => rows.find((r) => r.sig === sig), say = (list) => list.map((s) => `${s} ${row(s).n.join('')}`).join('; ');
  ok(['2x', '3x', '22x'].every((s) => row(s).solid === false && row(s).n.join('') === '1110'), '2×, 3× and 22× have their line likewise: on the figure, through the first leg, on the closed sheet, and none on the open one', `(lines on the figure, half way, closed, at the fold's 0.4: ${say(['2x', '3x', '22x'])})`);
  ok(row('xx').solid === false && row('xx').n[0] === 2 && row('xx').n[2] >= 1 && row('xx').n[3] === 0, 'the Klein bottle has its two seams on the figure and, closed, the curve where its neck goes through its wall; none on the open sheet', `(${say(['xx'])}; half way between the two its first leg has ${row('xx').n[1]}: not built, see REQUESTS.md)`);
  ok(['*x', 'ix', 'o', '333'].every((s) => row(s).n.join('') === '0000'), 'a sheet that does not pass through itself has no line anywhere: the Möbius band and the frieze\'s band are drawn as bands, and a two-sided sheet has nothing to cross', `(${say(['*x', 'ix', 'o', '333'])})`);

  // ---- the zip of × that plays the unfolding's motion: the line from where the rim meets itself, paling into the seam
  await P.goto(baseFor() + '#k=x&chart=projdisc&print=clocks&marks=0&tab=surface&zip=0'); await P.reload();
  await P.waitForFunction(() => { const z = window.orbiflow && window.orbiflow.zip ? window.orbiflow.zip.state() : null; return z && z.open && z.drawn && !z.busy; }, null, { timeout: 60000 }).catch(() => null);
  const zs = async (p) => { await P.evaluate((p) => window.orbiflow.zip.to(p), p); await waitFrames(P, 6); return P.evaluate(() => { const z = window.orbiflow.zip.state(); return { pos: z.pos, motions: z.motions, cross: z.cross }; }); };
  // (its legs on the rail: round to 0.286, fold to 0.821, draw to the end; the rim meets itself at 0.7 of the fold)
  const film = [];
  for (const p of [0.1, 0.5, 0.75, 0.821, 0.9, 0.97, 1]) film.push(await zs(p));
  const n = film.map((z) => z.cross.lines), al = film.map((z) => z.cross.alpha);
  ok(film[0].motions.join() === 'unfold' && n.join('') === '0011110' && al[2] > 0.99 && al[3] > 0.99 && al[4] > 0.99 && al[5] > 0 && al[5] < 0.6, 'Zip it up, where it plays ×\'s unfolding, carries the same line: none while the disc rounds and the rim is open, one from where the rim meets itself through the draw, paling as the seam settles, and none on the figure it rests on', `(at 0.1, 0.5, 0.75, 0.821, 0.9, 0.97, 1 of the rail: ${n.join(', ')} lines, as strong as ${al.map((v) => v.toFixed(2)).join(', ')})`);
  await ctx.close();
  ok(errors.length === err0, 'no error on the page through it', errors.slice(err0, err0 + 3).join(' | '));
}, 25);

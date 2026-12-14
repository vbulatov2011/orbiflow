import { section, errors, ok, waitFrames, openBare, rest } from '../harness.mjs';

// -- his note of Wed 9 Dec 2026, 13:41: "when I do the long press on play, it lets me control the speed. Um, make
// it possible to do it. Right now, it's maximum times four. Make it maximum times sixteen." The slider of the card
// keeps its scale (every half of its unit doubles the pace; four times is still at 1) and runs on to 2.
section('his note of Tue 8 Dec 2026, 13:35: Play pressed, stopped and pressed again goes the way it went (433: "Every time I press play and stop, it starts scrolling in a different direction")', async () => {
  const err0 = errors.length;
  // (the way the picture goes, two ways: the page's own word for the heading, and where the page's record of the
  // picture's motion says the point under the middle went in `ms`. The second is the heading of a chord: it leaves
  // the line's own heading by a degree or so over 0.2 of a unit, and by more over more, so a faster slide is read
  // over a shorter time. per: units a second.)
  const going = (pg, ms = 400) => pg.evaluate(async (ms) => {
    const q = window.orbiflow.play();
    if (!q) return null;
    const g1 = window.orbiflow.gone().slice(), t1 = performance.now();
    await new Promise((r) => setTimeout(r, ms));
    const g2 = window.orbiflow.gone().slice(), t2 = performance.now();
    const inv = [g1[0], g1[3], -g1[6], g1[1], g1[4], -g1[7], -g1[2], -g1[5], g1[8]], D = [0, 0, 0, 0, 0, 0, 0, 0, 0];
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) D[3 * i + j] = g2[3 * i] * inv[j] + g2[3 * i + 1] * inv[3 + j] + g2[3 * i + 2] * inv[6 + j];
    const far = Math.hypot(D[2], D[5]);
    const now = window.orbiflow.play();
    return { word: now ? now.dirDeg : q.dirDeg, seen: far > 1e-6 ? (Math.atan2(D[5], D[2]) * 180) / Math.PI : null, far, per: far / ((t2 - t1) / 1000), kind: q.kind };
  }, ms);
  const spread = (a) => (a.every((d) => Number.isFinite(d)) ? Math.max(...a.map((d) => Math.abs(((d - a[0] + 540) % 360) - 180))) : NaN);
  // (the key's stop, and whether it told the picture anew: the numbers the picture is told with, read a line before
  // the key's click and a line after it, with no frame between; a stop that settles nothing leaves them as they were)
  const stopByKey = (pg) => pg.evaluate(() => {
    const m = window.orbiflow.model(), v0 = m.st.view.slice(), r0 = m.st.root;
    document.getElementById('go2').click();
    return { off: !window.orbiflow.play(), retold: m.st.root !== r0 || m.st.view.some((v, i) => Math.abs(v - v0[i]) > 1e-9) };
  });
  for (const [name, hash] of [['433', 'k=433&print=chain'], ['∗433', 'k=*433&print=chain']]) {
    const { ctx, page: pg } = await openBare({ viewport: { width: 1100, height: 820 } }, hash);
    await rest(pg);
    const rows = [];
    let retold = 0;
    for (let k = 0; k < 5; k++) {
      await pg.click('#go2');
      const went = await pg.waitForFunction(() => { const p = window.orbiflow.play(); return !!p && p.kind === 'go' && !p.lead && p.done > 0.05; }, null, { timeout: 10000 }).then(() => true, () => false);
      await pg.waitForTimeout(1200);
      const g = await going(pg);
      const st = await stopByKey(pg);
      await rest(pg);
      if (st.retold) retold++;
      rows.push({ went, off: st.off, ...(g || {}) });
    }
    const words = rows.map((r) => r.word), seen = rows.map((r) => r.seen), sw = spread(words), ss = spread(seen);
    ok(rows.every((r) => r.went && r.off && r.kind === 'go') && retold >= 1 && sw < 1 && ss < 2,
      `${name}: five times Play's key is pressed, the picture slides, the key stops it. Each stop tells the picture from the tile now under its middle, and every press after it takes up the line of before: the heading is one, by the page's word and by where the picture goes`,
      `(the page's word, degrees: ${words.map((d) => (Number.isFinite(d) ? d.toFixed(1) : '?')).join(', ')}; the picture's own way: ${seen.map((d) => (Number.isFinite(d) ? d.toFixed(1) : '?')).join(', ')}; ${retold} of the five stops told the picture from another tile)`);
    // a hand between a stop and a press: the line is let go, and Play goes still
    const box = await pg.evaluate(() => { const b = document.getElementById('c2').getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2 }; });
    await pg.mouse.move(box.x, box.y); await pg.mouse.down(); await pg.mouse.move(box.x + 60, box.y + 25, { steps: 6 }); await pg.mouse.up();
    await rest(pg);
    await pg.click('#go2');
    const after = await pg.waitForFunction(() => { const p = window.orbiflow.play(); return !!p && p.kind === 'go' && !p.lead && p.done > 0.05; }, null, { timeout: 10000 }).then(() => true, () => false);
    const g2 = after ? await going(pg) : null;
    await pg.click('#go2');
    await pg.waitForFunction(() => !window.orbiflow.play(), null, { timeout: 8000 }).catch(() => {});
    // Centre, then a press: the picture is another, and Play goes
    await pg.click('#reset2');
    await rest(pg);
    await pg.click('#go2');
    const centred = await pg.waitForFunction(() => { const p = window.orbiflow.play(); return !!p && p.kind === 'go' && !p.lead && p.done > 0.05; }, null, { timeout: 10000 }).then(() => true, () => false);
    const g3 = centred ? await going(pg) : null;
    await pg.click('#go2');
    await pg.waitForFunction(() => !window.orbiflow.play(), null, { timeout: 8000 }).catch(() => {});
    ok(after && !!g2 && Number.isFinite(g2.seen) && g2.far > 0.02 && centred && !!g3 && Number.isFinite(g3.seen) && g3.far > 0.02,
      `${name}: after a hand has moved the picture, and after Centre, Play looks for its line anew and the picture slides`,
      `(after a hand: ${g2 ? `${Number.isFinite(g2.seen) ? g2.seen.toFixed(1) : '?'} degrees, ${g2.far.toFixed(3)} in 400 ms` : 'no slide'}; after Centre: ${g3 ? `${Number.isFinite(g3.seen) ? g3.seen.toFixed(1) : '?'} degrees, ${g3.far.toFixed(3)} in 400 ms` : 'no slide'})`);
    await ctx.close();
  }
  // ---- at a pace of the card under the Play key held, and the other way (his note of Wed 9 Dec 2026, 13:41, took
  // the pace to sixteen times): the line of a stop was taken up only at the page's own pace
  {
    const { ctx, page: pg } = await openBare({ viewport: { width: 1100, height: 820 } }, 'k=433&print=chain');
    await rest(pg);
    const apart = (a, b) => Math.abs(((a - b + 540) % 360) - 180);
    const card = async (act) => { await pg.evaluate(() => window.orbiflow.path.open()); await pg.waitForFunction(() => window.orbiflow.path.state().open, null, { timeout: 5000 }).catch(() => {}); await act(); await waitFrames(pg, 2); };
    const shut = async () => { await pg.evaluate(() => window.orbiflow.path.close()); await waitFrames(pg, 2); };
    const pace = (x) => pg.evaluate((x) => { const r = document.getElementById('path-rate'); r.value = String(x); r.dispatchEvent(new Event('input', { bubbles: true })); r.dispatchEvent(new Event('change', { bubbles: true })); return window.orbiflow.path.get().rate; }, x);
    const goes = () => pg.waitForFunction(() => { const p = window.orbiflow.play(); return !!p && p.kind === 'go' && !p.lead && p.done > 0.05; }, null, { timeout: 10000 }).then(() => true, () => false);
    let rate = 0;
    await card(async () => { rate = await pace(1); });
    await shut();
    const rows = [];
    let retold = 0;
    for (let k = 0; k < 5; k++) {
      await pg.click('#go2');
      const went = await goes();
      await pg.waitForTimeout(350);
      const g = await going(pg, 100);
      const st = await stopByKey(pg);
      await rest(pg);
      if (st.retold) retold++;
      rows.push({ went, off: st.off, ...(g || {}) });
    }
    const words = rows.map((r) => r.word), seen = rows.map((r) => r.seen);
    ok(rate === 4 && rows.every((r) => r.went && r.off && apart(r.seen, r.word) < 3) && retold >= 1 && spread(words) < 1 && spread(seen) < 2,
      '433 at four times the page\'s pace, set on the card of Play\'s path: five presses of the key, five stops, and the heading is one',
      `(the pace ×${rate}; the page's word, degrees: ${words.map((d) => (Number.isFinite(d) ? d.toFixed(1) : '?')).join(', ')}; the picture's own way: ${seen.map((d) => (Number.isFinite(d) ? d.toFixed(1) : '?')).join(', ')}; ${retold} of the five stops told the picture from another tile)`);
    // The other way (a pace below nought: the card's key for it is gone since Fri 11 Dec 2026), set between a stop
    // and a press: the same line, gone along the other way
    await card(async () => { await pg.evaluate(() => { const p = window.orbiflow.path.get(); window.orbiflow.path.set({ ...p, rate: -p.rate }); }); });
    await shut();
    const back = await pg.evaluate(() => window.orbiflow.path.get().rate);
    await pg.click('#go2');
    const went2 = await goes();
    await pg.waitForTimeout(350);
    const g2 = await going(pg, 100);
    ok(back === -4 && went2 && !!g2 && apart(g2.word, words[0] + 180) < 1 && apart(g2.seen, g2.word) < 3,
      '433: the other way set between a stop and a press: Play goes back along the line it came on, a half turn from its heading',
      `(the pace ×${back}; it went ${Number.isFinite(words[0]) ? words[0].toFixed(1) : '?'} degrees by the page's word, now ${g2 && Number.isFinite(g2.word) ? g2.word.toFixed(1) : '?'}; by the picture ${Number.isFinite(seen[0]) ? seen[0].toFixed(1) : '?'}, now ${g2 && Number.isFinite(g2.seen) ? g2.seen.toFixed(1) : '?'})`);
    // the pace's slider moved under the slide that goes on: the same line at another pace; and the other way set
    // under it: the slide turns round on its line
    // (the pace is read over a tenth of a second at four times, where one late frame is a sixth of the way: half the
    // pace is taken as 0.3 to 0.75 of it. A slide that does not take the new pace reads 1.)
    let rate3 = 0;
    await card(async () => { rate3 = await pace(0.5); });
    await pg.waitForTimeout(250);
    const g3 = await going(pg, 200);
    await pg.evaluate(() => { const p = window.orbiflow.path.get(); window.orbiflow.path.set({ ...p, rate: -p.rate }); });
    await pg.waitForTimeout(250);
    const g4 = await going(pg, 200);
    const rate4 = await pg.evaluate(() => window.orbiflow.path.get().rate);
    await shut();
    const st4 = await stopByKey(pg);
    await rest(pg);
    ok(rate3 === -2 && rate4 === 2 && !!g2 && !!g3 && !!g4 && st4.off && apart(g3.word, g2.word) < 1 && apart(g3.seen, g3.word) < 3 && g3.per > 0.3 * g2.per && g3.per < 0.75 * g2.per
      && apart(g4.word, words[0]) < 1 && apart(g4.seen, g4.word) < 3 && g4.per > 0.3 * g2.per && g4.per < 0.75 * g2.per,
      '433: under a slide that goes on, the pace\'s slider moved to twice the page\'s keeps the line and halves the pace it had at four times; "The other way" pressed under it turns the slide round on that line',
      `(at ×${rate3}: ${g3 && Number.isFinite(g3.word) ? g3.word.toFixed(1) : '?'} degrees by the page's word, ${g3 && Number.isFinite(g3.seen) ? g3.seen.toFixed(1) : '?'} by the picture, at ${g3 && g2 ? (g3.per / g2.per).toFixed(2) : '?'} of the pace it had at four times; then at ×${rate4}: ${g4 && Number.isFinite(g4.word) ? g4.word.toFixed(1) : '?'} and ${g4 && Number.isFinite(g4.seen) ? g4.seen.toFixed(1) : '?'} degrees, at ${g4 && g2 ? (g4.per / g2.per).toFixed(2) : '?'} of it)`);
    await ctx.close();
  }
  ok(errors.length === err0, 'no error on the page through all of it', errors.slice(err0, err0 + 4).join(' | '));
}, 60);

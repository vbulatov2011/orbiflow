import { section, ok, openBare, rest, pick } from '../harness.mjs';

section('his note of Sun 6 Dec 2026, 13:24: oof opens with its middle pair of pants in the middle of the picture and on a finer grid; Centre and its address bring it back there, and Play slides along the line it stands on', async () => {
  // "I'm looking at OOF view, and the default view is actually the animation is quite blurry and seems to have wrong
  // scale. But yeah, it looks bad in the default view. So either improve the rendering or change the, the default
  // starting position for that shape when I switch to that shape"
  const where = (pg) => pg.evaluate(() => {
    const mm = window.orbiflow.model(), st = mm.st, g = mm.geo, s = window.orbiflow.state(), f = window.orbiflow.fluid ? window.orbiflow.fluid() : null, l = window.orbiflow.goLine();
    const M = g.M[st.root], c = g.hex[st.root].centre, z = M[6] * c[0] + M[7] * c[1] + M[8] * c[2];
    return { sig: s.sig, address: s.address, print: s.print, root: st.root, home: st.home, off: Math.acosh(Math.max(1, z)), view: Array.from(st.view), dye: f ? f.dyeRes : null, sim: f ? f.simRes : null, line: l ? l.len : null };
  });
  const gap = (a, b) => Math.max(...a.map((x, j) => Math.abs(x - b[j])));
  const hasView = (a) => /[&]v=/.test(a);
  const put = async (pg, sig) => { await pick(pg, sig); await pg.waitForFunction((t) => window.orbiflow.state().sig === t, sig, { timeout: 8000 }); await rest(pg); };
  const grid = async (pg) => { await pg.waitForTimeout(900); return (await where(pg)).dye; };
  let { ctx, page: B } = await openBare({ viewport: { width: 1280, height: 800 } }, 'k=oof');
  await rest(B);
  const w0 = await where(B), dye0 = await grid(B);
  ok(w0.sig === 'oof' && w0.print === 'jets' && w0.home === 2 && w0.root === 2 && w0.off < 0.01 && !hasView(w0.address),
    'oof is built standing on the pair of pants in the middle of its tree, the one its two handles and its funnel all open from, and opens with that pair in the middle of the picture; its address needs no view (his note: "change the default starting position for that shape")',
    `(pair ${w0.home} of 0, 1, 2; its middle ${w0.off.toFixed(4)} from the picture's; ${w0.address})`);
  ok(dye0 === 1024 && w0.sim > 0, 'and its Jets are painted on a grid of 1024, where it was 512: a piece that fills the disc is as wide a thing to paint as one in the half-plane, which had that grid (his note: "quite blurry ... improve the rendering")', `(dye ${dye0}, the flow's grid ${w0.sim})`);
  ok(Math.abs(w0.line - 5.591) < 1e-3, 'the line it stands on is the closed geodesic through that pair\'s body, 5.59 long, and Play would slide along it', `(${w0.line && w0.line.toFixed(4)})`);
  // Play: half the line's length, and the picture still stands on the line; Centre; then the whole length
  await B.evaluate((L) => window.orbiflow.goOn(true, L / 2, 3), w0.line);
  const going = await B.evaluate(() => window.orbiflow.play());
  await B.waitForFunction(() => !window.orbiflow.play(), null, { timeout: 30000 }); await rest(B);
  const w1 = await where(B);
  await B.click('#reset2'); await rest(B);
  const w2 = await where(B);
  ok(going && going.kind === 'go' && Math.abs(going.len - w0.line) < 1e-9 && hasView(w1.address) && gap(w1.view, w0.view) > 0.1 && Math.abs(w1.line - w0.line) < 1e-6 && w2.root === 2 && gap(w2.view, w0.view) < 1e-9 && !hasView(w2.address),
    'Play slides the picture along that line: half its length on, the picture is another and still stands on the line; Centre brings back the picture it opened with',
    `(half-way: pair ${w1.root}, the line ${w1.line && w1.line.toFixed(4)}; after Centre: pair ${w2.root}, the view ${gap(w2.view, w0.view).toExponential(1)} off)`);
  await B.evaluate((L) => window.orbiflow.goOn(true, L, 3), w0.line);
  await B.waitForFunction(() => !window.orbiflow.play(), null, { timeout: 30000 }); await rest(B);
  const w3 = await where(B);
  ok(w3.root === 2 && gap(w3.view, w0.view) < 1e-6 && w3.off < 0.01, 'after the whole length of the line the picture is the one it began as', `(the view ${gap(w3.view, w0.view).toExponential(1)} off; pair ${w3.root})`);
  // dragged off the line: Play is along the shortest closed geodesic, as on every surface; Centre brings it back
  await B.click('#reset2'); await rest(B);
  const r = await B.evaluate(() => { const b = document.getElementById('c2').getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; });
  await B.mouse.move(r[0], r[1]); await B.mouse.down();
  for (let i = 1; i <= 10; i++) { await B.mouse.move(r[0] + 9 * i, r[1] + 5 * i); await B.waitForTimeout(16); }
  await B.waitForTimeout(250); await B.mouse.up(); await rest(B);
  const w4 = await where(B);
  await B.click('#reset2'); await rest(B);
  const w5 = await where(B);
  ok(hasView(w4.address) && gap(w4.view, w0.view) > 0.05 && Math.abs(w4.line - 2) < 1e-6 && gap(w5.view, w0.view) < 1e-9 && !hasView(w5.address) && Math.abs(w5.line - w0.line) < 1e-9,
    'dragged off that line, Play is along the shortest closed geodesic, a handle\'s waist, as on any surface; Centre stands it on its line again',
    `(dragged: the line ${w4.line && w4.line.toFixed(4)}; after Centre ${w5.line && w5.line.toFixed(4)}, the view ${gap(w5.view, w0.view).toExponential(1)} off)`);
  await ctx.close();
  // its address, with no view, is that picture; a link with a view is the picture it was written for, and Centre brings that to the opening
  ({ ctx, page: B } = await openBare({ viewport: { width: 1280, height: 800 } }, w0.address));
  await rest(B);
  const a0 = await where(B);
  await ctx.close();
  ({ ctx, page: B } = await openBare({ viewport: { width: 1280, height: 800 } }, w0.address + '&v=0_0_0_0'));
  await rest(B);
  const a1 = await where(B);
  await B.click('#reset2'); await rest(B);
  const a2 = await where(B);
  ok(a0.home === 2 && a0.root === 2 && gap(a0.view, w0.view) < 1e-9 && !hasView(a0.address) && a1.root === 0 && a1.home === 2 && /[&]v=0_0_0_0/.test(a1.address) && gap(a1.view, w0.view) > 0.1 && a2.root === 2 && gap(a2.view, w0.view) < 1e-9 && !hasView(a2.address),
    'a page opened on oof\'s address is the page opened on its symbol; a link with a view shows what it was written for, and Centre brings it to where oof opens',
    `(the address: pair ${a0.root}, the view ${gap(a0.view, w0.view).toExponential(1)} off; with v=0_0_0_0: pair ${a1.root}, built on ${a1.home}; after Centre pair ${a2.root}, ${gap(a2.view, w0.view).toExponential(1)} off)`);
  // its kin, and those that are left as they open
  const kin = [], left = [], grids = [];
  for (const [sig, home] of [['ooff', 2], ['ooof', 3], ['offf', 1]]) { await put(B, sig); const w = await where(B); kin.push({ sig, want: home, home: w.home, root: w.root, off: w.off, v: hasView(w.address), line: w.line }); }
  ok(kin.every((k) => k.home === k.want && k.root === k.want && k.off < 0.01 && !k.v && k.line > 5 && k.line < 6.9),
    'the other surfaces of handles and ends with a funnel among them open so too, each on the middle pair of its tree, on the closed geodesic through that pair',
    `(${kin.map((k) => `${k.sig}: pair ${k.home}, ${k.off.toFixed(4)} off, the line ${k.line.toFixed(3)}`).join('; ')})`);
  for (const [sig, line] of [['of', 1.7751], ['off', 2], ['oo', 0], ['ooo', 0], ['o33', 0], ['ooooooo', 0]]) { await put(B, sig); const w = await where(B); left.push({ sig, home: w.home, v: hasView(w.address), line: w.line, want: line }); }
  ok(left.every((k) => (k.sig === 'ooooooo' ? k.home === 11 : k.home === 0) && !k.v && (!k.want || Math.abs(k.line - k.want) < 1e-3)),
    'the others open as they did: a handle and a funnel on its shortest closed geodesic, the closed surfaces on their first pair (ooooooo on the top of its tree, and its address now needs no view either)',
    `(${left.map((k) => `${k.sig}: pair ${k.home}${k.want ? ', the line ' + k.line.toFixed(4) : ''}${k.v ? ', a view in its address' : ''}`).join('; ')})`);
  // the grid: wide pieces 1024, the others 512 as before
  for (const [sig, want] of [['oof', 1024], ['ooo', 1024], ['off', 1024], ['o33', 512], ['o2', 512]]) { await put(B, sig); grids.push({ sig, want, dye: await grid(B) }); }
  ok(grids.every((g) => g.dye === g.want), 'the finer grid is for a piece that fills the disc; a smaller one keeps its 512', `(${grids.map((g) => `${g.sig} ${g.dye}`).join(', ')})`);
  await ctx.close();
  // a phone keeps its grids
  ({ ctx, page: B } = await openBare({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }, 'k=oof'));
  await rest(B);
  const ph = await where(B), phDye = await grid(B);
  await put(B, 'o33');
  const phDye33 = await grid(B);
  ok(ph.home === 2 && ph.root === 2 && ph.off < 0.01 && phDye === phDye33 && phDye < 1024, 'on a phone\'s screen oof opens on the same pair, and its grid is the phone\'s own, the one a smaller piece has there', `(pair ${ph.root}; oof ${phDye}, o33 ${phDye33})`);
  await ctx.close();
});

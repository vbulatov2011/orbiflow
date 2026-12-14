import { TELEMETRY_TRACES } from '../../perf/traces.mjs';
import { contextOf, pick as pickDevices } from '../../lib/devices.mjs';
import { section, ok, waitFrames, settled, open } from '../harness.mjs';

section('his notes of Fri 11 Dec 2026 on the Clocks (11:43 "I want to avoid this kind of sharp angles"; 11:54, of 2∗ on the globe, "when I\'m scrolling things are appearing and disappearing"; 12:04, of 24∞, "I\'m seeing a lot of ghosting ... This kind of thing should be caught automatically"; 12:04, of 23∞, "The rim is blinking weirdly") and on Time + Color (10:29, of 4•, "There is a generator. It\'s a quarter turn"; 10:30, of ∞∞, "it just stretches things ... visually there is no change")', async () => {
  const desk = { viewport: { width: 1280, height: 800 }, colorScheme: 'dark' };
  const R = (v) => Math.round(100 * v) / 100;
  const frame = (pg) => pg.evaluate(() => new Promise((r) => requestAnimationFrame(() => r(1))));
  // what a frame says: the Clocks' own state, the pane's blur, the page's meters of ghosts and pops
  const read = (pg) => pg.evaluate(() => {
    const c = window.orbiflow.clocks(), b = window.orbiflow.motion.blurInfo() || {}, f = window.orbiflow.fidelity.get();
    return { on: c.on, mesh: !!c.mesh, drawn: c.drawn || 0, dots: c.dots || 0, copies: c.copies || 0, shutter: c.shutter || '', pops: c.pops || 0, lost: c.lost || 0, blur: !!b.blurActive, ghosts: parseInt((window.orbiflow.fidelity.mark() || {}).ghostText || '', 10) || 0, fpops: f.pops || 0, ms: c.ms || 0, problem: c.problem || '' };
  });
  // a drag to and fro along a slanted line, one step of the hand a frame, from a place off the middle
  const drag = async (pg, step, frames) => {
    const box = await (await pg.$('#stage2')).boundingBox(), small = Math.min(box.width, box.height), cx = box.x + box.width / 2 - 0.12 * small, cy = box.y + box.height / 2 - 0.1 * small;
    const per = Math.max(3, Math.min(14, Math.floor((0.33 * small) / step))), seen = [];
    await pg.mouse.move(cx, cy); await pg.mouse.down();
    for (let i = 1; i <= frames; i++) { const leg = Math.floor((i - 1) / per), k = (i - 1) % per + 1, off = leg % 2 ? per - k : k; await pg.mouse.move(cx + step * off * 0.86, cy + step * off * 0.5); await frame(pg); seen.push(await read(pg)); }
    await pg.mouse.up();
    return seen;
  };
  const up = async (pg) => { await pg.waitForFunction(() => window.orbiflow.clocks().on && (window.orbiflow.clocks().drawn || 0) + (window.orbiflow.clocks().dots || 0) > 0, null, { timeout: 8000 }).catch(() => null); await waitFrames(pg, 4); };
  const rest = async (pg) => { await pg.waitForFunction(() => !window.orbiflow.clocks().baked, null, { timeout: 5000 }).catch(() => null); await pg.waitForTimeout(700); };

  // The cameras where motion was slow, at the two measured sizes. A
  // phone globe uses the canvas shutter, a tablet globe the native mesh.
  // Both paths should return to an unblurred painting once at rest.
  for (const tr of TELEMETRY_TRACES.filter(t => t.print === 'clocks')) {
    for (const device of pickDevices('ipad-safari,pixel-9')) {
      const { ctx, page: C } = await open(contextOf(device), tr.hash.replace('&play=1', ''), true, true);
      await settled(C); await up(C);
      const moving = await drag(C, 24, 24);
      await rest(C);
      const after = await read(C), mesh = tr.chart !== 'globe' || device.id !== 'pixel-9';
      const frames = moving.filter(x => x.mesh === mesh && x.blur && x.shutter && x.drawn > 0).length;
      ok(frames >= 0.3 * moving.length && !after.mesh && !after.shutter && after.drawn > 0,
        tr.id + ' at ' + device.id + ' size feeds the shutter from the ' + (mesh ? 'mesh' : 'canvas') + ' and returns to a sharp picture',
        frames + ' of ' + moving.length + ' frames, ' + after.drawn + ' scrolls at rest');
      await ctx.close();
    }
  }

  // -- 2∗ on the globe, the view he had: every copy that faces the eye has its scroll, cut off at the limb; none is
  // left out for a point of it behind the globe. And as the globe turns there are scrolls at every frame.
  {
    const { ctx, page: G } = await open(desk, 'k=2*&print=clocks&marks=0&v=0.2493405_-0.5941044_-0.5711376_0.5085971&z=0.918', true, true);
    await settled(G); await up(G);
    const g0 = await read(G);
    const ink0 = await G.evaluate(() => { const cv = document.getElementById('clocks'), d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data; let n = 0; for (let i = 3; i < d.length; i += 16) if (d[i] > 8) n++; return n / (d.length / 16); });
    await G.evaluate(() => window.orbiflow.fidelity.reset());
    const slow = await drag(G, 5, 60);
    await rest(G);
    await G.evaluate(() => window.orbiflow.fidelity.reset());
    const fast = await drag(G, 26, 42);
    await rest(G);
    const g1 = await read(G), own = fast.filter((x) => x.shutter === 'own').length, least = Math.min(...slow.map((x) => x.drawn), ...fast.map((x) => x.drawn));
    ok(g0.on && g0.copies === 4 && g0.drawn >= 2 && ink0 > 0.05 && least >= 2 && slow[slow.length - 1].pops === 0,
      '2∗ on the globe, as he had it when he said that things were appearing and disappearing: of its four scrolls those that reach the side facing the eye are drawn (two of them here, or three), each cut off where the globe ends (none was drawn there before: every one of them had a point behind the globe, and a scroll with such a point was left out whole); and while the globe is turned there are scrolls at every frame',
      `(${g0.drawn} of ${g0.copies} drawn at rest, ${R(100 * ink0)}% of the picture under them; the fewest in a frame of the turn: ${least})`);
    // (a good part of the frames, not most: on a machine with ten browsers at work a frame that is late goes without)
    ok(own >= 0.3 * fast.length && fast.every((x) => x.shutter !== 'own' || x.blur) && fast[fast.length - 1].ghosts <= 2 && g1.shutter === '',
      'and turned fast it goes through a shutter, which is the Clocks\' own on the sphere (the pane has none there for a picture drawn in two dimensions): the page\'s meter counts no ghosts, and when the hand lets go the sharp picture is back',
      `(${own} of ${fast.length} frames through it; ${fast[fast.length - 1].ghosts} ghosts counted; ${R(Math.max(...fast.map((x) => x.ms)))} ms the slowest frame's drawing)`);
    await ctx.close();
  }

  // -- 24∞, where he saw the ghosting: under a fast drag the scrolls are in the pane's own blurred picture, with the
  // marks; no ghosts; no copy comes or goes at once; let go, the sharp picture is back on the Clocks' canvas
  {
    const { ctx, page: K } = await open(desk, 'k=24i&print=clocks&marks=0', true, true);
    await settled(K); await up(K);
    await K.evaluate(() => window.orbiflow.fidelity.reset());
    const fast = await drag(K, 26, 42);
    await rest(K);
    const k1 = await read(K), pane = fast.filter((x) => x.shutter === 'pane' && x.blur).length, end = fast[fast.length - 1];
    // (a good part of the frames, and no frame that the pane blurred without the scrolls in its picture)
    ok(pane >= 0.3 * fast.length && fast.filter((x) => x.blur && x.shutter !== 'pane').length <= 2 && end.ghosts <= 2 && end.pops === 0 && k1.shutter === '' && k1.drawn > 20,
      '24∞ dragged fast, where he saw "a lot of ghosting": the scrolls go through the picture\'s own shutter with everything else that moves (they are drawn onto the pane\'s canvas, and blurred there), the meter counts no ghosts, no copy comes or goes at once, and the sharp picture is back when the hand lets go',
      `(${pane} of ${fast.length} frames through the shutter; ${end.ghosts} ghosts; ${end.pops} copies came or went; ${R(Math.max(...fast.map((x) => x.ms)))} ms the slowest frame's drawing)`);
    await ctx.close();
  }

  // -- 23∞ at the cusp, the view he had: dragged slowly, no copy large enough to see comes or goes at once (the
  // view's own count, which the page's meter of pops is told of), and the meter counts no pop
  {
    const { ctx, page: C } = await open(desk, 'k=23i&p=012&c=&print=clocks&marks=0&v=0_0.5896995161_2.0374437219_-1.2958876722', true, true);
    await settled(C); await up(C);
    const c0 = await read(C);
    await C.waitForTimeout(600);
    await C.evaluate(() => window.orbiflow.fidelity.reset());
    const slow = await drag(C, 2.5, 80), end = slow[slow.length - 1];
    await rest(C);
    ok(c0.drawn > 50 && c0.dots > 300 && end.pops === c0.pops && end.lost === c0.lost && end.fpops === 0 && Math.min(...slow.map((x) => x.drawn + x.dots)) > 0.6 * (c0.drawn + c0.dots),
      '23∞ with the cusp in the picture, as he had it when "the rim is blinking": dragged slowly, no copy large enough to see comes or goes at once, and the page\'s meter counts no pop (the copies are walked from the largest down, so that what is left out is the smallest; a scroll too small to draw is a dot that fades out by its size)',
      `(${c0.drawn} scrolls and ${c0.dots} dots at rest; ${end.pops - c0.pops} copies came or went in ${slow.length} frames; ${end.fpops} pops on the meter; the fewest things drawn in a frame: ${Math.min(...slow.map((x) => x.drawn + x.dots))})`);
    await ctx.close();
  }

  // -- every chart has its scrolls: the surfaces with one copy and two, the sphere's three charts, a rosette's three
  {
    const got = [];
    for (const hash of ['k=1&print=clocks&marks=0', 'k=x&print=clocks&marks=0', 'k=2*&print=clocks&marks=0&chart=stereo', 'k=2*&print=clocks&marks=0&chart=peirce', 'k=*532&print=clocks&marks=0&chart=peirce',
      'k=4.&print=clocks&marks=0', 'k=4.&print=clocks&marks=0&chart=logpolar', 'k=4.&print=clocks&marks=0&chart=riemann', 'k=1.&print=clocks&marks=0', 'k=*442&print=clocks&marks=0&chart=riemann']) {
      const { ctx, page: P } = await open(desk, hash, true, true);
      await settled(P); await up(P);
      const p = await read(P), print = (await P.evaluate(() => window.orbiflow.state().print));
      got.push({ hash, print, ...p });
      await ctx.close();
    }
    const bad = got.filter((x) => x.print !== 'clocks' || !x.on || x.problem || !(x.drawn + x.dots > 0));
    ok(bad.length === 0,
      'the Clocks stand on every one of these: the sphere with no symmetry (one scroll) and the sphere of one cross-cap (two), which had none; 2∗ and ∗532 in the stereographic chart and in Peirce\'s square, where a scroll that the chart tears is drawn in every tile it lies in; a rosette in its three charts, which had no Clocks at all; and a wallpaper on Riemann\'s sphere',
      `(${got.map((x) => `${x.hash.replace(/^k=|&print=clocks&marks=0/g, '').replace('&chart=', ' ')}: ${x.drawn}`).join('; ')}${bad.length ? '; WRONG: ' + bad.map((x) => x.hash + ' ' + x.print + ' "' + x.problem + '"').join(', ') : ''})`);
  }

  // -- 4•: its quarter turn is a generator; the card lists it and offers the periods it can take (the others are gray,
  // as his note of 11:36 asked and another session built); an offset gives kinds of copy to the Clocks and to the Jets
  {
    const { ctx, page: Q } = await open(desk, 'k=4.&print=clocks&marks=0', true, true);
    await settled(Q); await up(Q);
    await Q.evaluate(() => window.orbiflow.tcCard('time')); await waitFrames(Q, 8);
    const card = () => Q.evaluate(() => {
      const pop = document.getElementById('tc-pop');
      return {
        open: !!pop && !pop.hidden, gens: [...pop.querySelectorAll('.tc-gen')].map((g) => g.querySelector('.tc-what').textContent.trim()),
        chips: [...pop.querySelectorAll('.tc-row .tc-chip[data-act="m"]')].map((b) => ({ v: b.dataset.val, gray: b.getAttribute('aria-disabled') === 'true', why: b.dataset.none ? b.title : '' })),
        note: (document.getElementById('tc-note') || {}).textContent || '', listed: [...document.querySelectorAll('#print-menu .print-opt')].filter((b) => !b.hidden).map((b) => b.dataset.print).join(','),
      };
    });
    const c0 = await card(), gray = c0.chips.filter((x) => x.gray).map((x) => x.v).join(','), free = c0.chips.filter((x) => !x.gray).map((x) => x.v).join(',');
    await Q.click('#tc-pop [data-act="time"][data-gen="0"][data-val="1"]').catch(() => null);
    await Q.waitForFunction(() => window.orbiflow.clocks().index === 2, null, { timeout: 6000 }).catch(() => null);
    const q1 = await Q.evaluate(() => ({ index: window.orbiflow.clocks().index, text: window.orbiflow.tc().text, problem: window.orbiflow.tc().info.problem, drawn: window.orbiflow.clocks().drawn }));
    await Q.evaluate(() => { window.orbiflow.tc('t4.1'); window.orbiflow.setPrint('jets'); });
    await Q.waitForFunction(() => window.orbiflow.tc().index === 4 && window.orbiflow.jets().jets.length > 0, null, { timeout: 12000 }).catch(() => null);
    const q2 = await Q.evaluate(() => ({ print: window.orbiflow.state().print, index: window.orbiflow.tc().index, problem: window.orbiflow.tc().info.problem, jets: window.orbiflow.jets().jets.length }));
    ok(c0.open && c0.gens.length === 1 && /4-fold rotation/.test(c0.gens[0]) && !/no generators/.test(c0.note) && /(^|,)clocks(,|$)/.test(c0.listed) && free === '2,4,6,8,12' && gray === '3,5' && c0.chips.filter((x) => x.gray).every((x) => /^No offsets in \w+ of the period on this surface/.test(x.why))
        && q1.index === 2 && q1.problem === '' && q1.drawn === 4 && q2.print === 'jets' && q2.index === 4 && q2.problem === '' && q2.jets > 0,
      '4•: the card lists its generator, the quarter turn (it said "This surface has no generators to give offsets to"), with the periods it can take, ÷2, 4, 6, 8, 12; ÷3 and ÷5, which no offset fits, are gray and say so; half a period for the turn gives the Clocks two kinds of copy, and a quarter gives the Jets four',
      `(generators: ${c0.gens.join(', ')}; open ${free}, gray ${gray}: "${(c0.chips.find((x) => x.gray) || {}).why}"; then ${q1.text}: ${q1.index} kinds of ${q1.drawn} scrolls; under the Jets t4.1: index ${q2.index}, ${q2.jets} jets)`);
    await ctx.close();
  }

  // -- ∞∞ under the Jets: an offset put on changes the picture no more than a few frames of its own motion do. (The
  // fields were kept as they lay in their textures and laid over a torus twice as long: every eddy twice as long.)
  {
    const { ctx, page: F } = await open(desk, 'k=ii&print=jets', true, true);
    await settled(F);
    await F.waitForFunction(() => { const fl = window.orbiflow.fluid(); return fl.ready && fl.active && window.orbiflow.jets().jets.length > 0; }, null, { timeout: 20000 }).catch(() => null);
    await F.waitForTimeout(6000);
    // (the picture as numbers: the stage's layers put together, small)
    const grab = () => F.evaluate(() => {
      const stage = document.querySelector('#stage2'), c = document.createElement('canvas'); c.width = 200; c.height = Math.round(200 * stage.clientHeight / stage.clientWidth);
      const g = c.getContext('2d'); g.fillStyle = '#131317'; g.fillRect(0, 0, c.width, c.height);
      const layers = [...stage.querySelectorAll('canvas')].filter((e) => !e.hidden && getComputedStyle(e).visibility !== 'hidden' && getComputedStyle(e).display !== 'none');
      layers.sort((a, b) => (Number(getComputedStyle(a).zIndex) || 0) - (Number(getComputedStyle(b).zIndex) || 0));
      for (const e of layers) { try { g.drawImage(e, 0, 0, c.width, c.height); } catch { /* nothing to give */ } }
      return Array.from(g.getImageData(0, 0, c.width, c.height).data);
    });
    const diff = (a, b) => { let t = 0; for (let i = 0; i < a.length; i += 4) t += Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]); return t / (a.length / 4) / 3; };
    const usual = [];
    for (let k = 0; k < 3; k++) { const a = await grab(); await waitFrames(F, 3); usual.push(diff(a, await grab())); }
    const before = await grab();
    await F.evaluate(() => window.orbiflow.tc('t2.1'));
    await waitFrames(F, 3);
    const across = diff(before, await grab());
    await F.waitForFunction(() => window.orbiflow.tc().index === 2, null, { timeout: 8000 }).catch(() => null);
    const f1 = await F.evaluate(() => ({ index: window.orbiflow.tc().index, problem: window.orbiflow.tc().info.problem }));
    const most = Math.max(...usual);
    ok(f1.index === 2 && f1.problem === '' && most > 0.5 && across < 1.5 * most + 1.5,
      '∞∞ under the Jets, the offset +1 put on its slide: the picture right after is no farther from the picture right before than two pictures a few frames apart are when nothing is changed (it was twice as far: the fluid\'s fields were laid over a torus twice as long as they had been made for, and every eddy was stretched to twice its length)',
      `(a few frames apart with nothing changed: ${usual.map(R).join(', ')} of 255 a pixel; across the click: ${R(across)}; then index ${f1.index})`);
    await ctx.close();
  }
});

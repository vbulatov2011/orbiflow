import { section, ok, waitFrames, open, state, pickPrint, pickWeave, rest, inked } from '../harness.mjs';

// ---- the weave on a polygon of mirrors
// His note of Fri 4 Dec 2026, 14:19: "the star 2223. if I turn on the weave, the weave is quite boring. Everything is
// the same color. I think I want this to be different colors." And of Sat 5 Dec, 22:22: "maybe add some heuristic to
// make sure that weave doesn't have ... too many ... stripes of the same color intersecting ... it's nicer when they
// are different colors." On a polygon of mirrors the bands had nothing to part (the page counted cone points and
// cusps only), so every band was gray and the Kagome weave, which takes one band of each colour, had one band and
// was never on offer. The corners are counted now: a band has the colour of the way it parts them, as on a sphere
// with cone points. On a polygon the short bands are its own sides: a run of sides that ends at two right angles is
// at right angles to the side before it and the side after it, so it is the band that parts its corners from the
// rest, and has that colour. Every other band along a mirror is gray as before.
section('the weave on a polygon of mirrors: the corners are what a band parts', async () => {
  const BLUE = '#0072B2', PURPLE = '#882E72', GRAY = '#56646f';
  const { ctx, page: W } = await open({ viewport: { width: 1100, height: 800 } }, 'k=*2223&print=weave&marks=0', true, true);
  const go = async (h, print) => { await W.evaluate((h) => { location.hash = h; }, h); await W.waitForFunction((p) => window.orbiflow.state().print === p && !window.orbiflow.state().moving && !!window.orbiflow.weave(), print); await rest(W); await waitFrames(W, 3); };
  const parts = () => W.evaluate(() => { const p = window.orbiflow.weaveParts(), k = window.orbiflow.kagomeStatus(), s = window.orbiflow.state(); return p ? { nF: p.nF, feats: s.feats.join(), sig: s.sig, print: s.print, ok: k.ok, reason: k.reason, bands: k.bands, crossings: k.crossings, classes: p.classes.map((c) => ({ color: String(c.color), mirror: c.mirror, side: c.side.join(''), own: c.cross.length })) } : null; });
  // (how much of the picture is in each hue, of the pixels with a clear colour: a gray band, the ground and the
  // fringes of a band are none)
  const hues = () => W.evaluate(() => {
    const d = window.orbiflow.shot().data, bins = new Array(36).fill(0); let n = 0;
    for (let i = 0; i < d.length; i += 4) {
      const r = d[i], g = d[i + 1], b = d[i + 2], mx = Math.max(r, g, b), mn = Math.min(r, g, b);
      n++;
      if (mx < 60 || mx - mn < 0.45 * mx) continue;
      let h = mx === r ? ((g - b) / (mx - mn)) % 6 : mx === g ? (b - r) / (mx - mn) + 2 : (r - g) / (mx - mn) + 4;
      h = ((h * 60) + 360) % 360;
      bins[Math.min(35, Math.floor(h / 10))]++;
    }
    return bins.map((c) => c / n);
  });
  const share = (bins, lo, hi) => { let t = 0; for (let b = lo; b <= hi; b++) t += bins[b]; return t; };
  const coloursOf = (p) => [...new Set(p.classes.map((c) => c.color))];

  // -- ∗2223, the surface of his note: the Weave as an address names it, then the list's "Weave"
  await rest(W); await W.waitForFunction(() => !!window.orbiflow.weave()); await waitFrames(W, 3);
  let p = await parts(), hb = await hues();
  ok(p && p.sig === '*2223' && p.feats === 'k0,k1,k2,k3' && p.nF === 4, '∗2223 has four corners and no cone point: the weave counts the corners as what its bands part', p ? `(${p.feats}; ${p.nF} counted)` : '(no weave)');
  ok(p && p.classes.length >= 2 && coloursOf(p).includes(BLUE) && coloursOf(p).includes(PURPLE) && !coloursOf(p).includes(GRAY) && p.classes.every((c) => c.own === 0) && share(hb, 19, 21) > 0.01 && share(hb, 30, 32) > 0.01,
    'the Weave of ∗2223 is in two colours, blue and purple, and no band is gray ("Everything is the same color. I think I want this to be different colors"); no band crosses a band of its own colour; both colours are in the picture', p ? `(${p.classes.map((c) => c.color + (c.mirror ? ' along a mirror' : '')).join(', ')}; ${(100 * share(hb, 19, 21)).toFixed(1)} % of the picture blue, ${(100 * share(hb, 30, 32)).toFixed(1)} % purple)` : '');
  const mir = p ? p.classes.filter((c) => c.mirror) : [];
  ok(mir.length >= 1 && mir.every((c) => c.color !== GRAY && c.side.length === 2), 'a side of the polygon between two right angles is a band in the colour of the two corners it parts from the other two', `(${mir.map((c) => 'corners ' + c.side.split('').join(' and ') + ': ' + c.color).join('; ')})`);
  ok(p && p.ok && p.bands === 2 && p.crossings === 1, 'with its bands in two colours ∗2223 can be drawn as a Kagome weave: one band of each, crossing', p ? `(${p.ok ? 'it can' : p.reason}: ${p.bands} bands, ${p.crossings} crossing)` : '');
  await pickPrint(W, 'chain'); await W.waitForFunction(() => window.orbiflow.state().print === 'chain' && !window.orbiflow.state().moving);
  await pickWeave(W); await rest(W); await waitFrames(W, 3);
  const listed = await state(W), kg = await W.evaluate(() => (window.orbiflow.kagome() || []).map((g) => ({ color: g.color, n: g.classes.filter((c) => c.drawn > 0).length })).filter((g) => g.n));
  hb = await hues();
  ok(listed.print === 'kagome' && /&print=kagome(&|$)/.test(listed.address) && kg.length === 2 && kg.every((g) => g.n === 1) && share(hb, 19, 21) > 0.01 && share(hb, 30, 32) > 0.01 && (await inked(W, 'c2')) > 6,
    'and "Weave" in the list shows it so: the Kagome weave of ∗2223, a blue band and a purple band', `(${listed.print}; ${kg.map((g) => g.color + ' x' + g.n).join(', ')}; ${(100 * share(hb, 19, 21)).toFixed(1)} % blue, ${(100 * share(hb, 30, 32)).toFixed(1)} % purple)`);

  // -- a pentagon of right angles: its five sides are five bands in five colours, each crossing the two beside it
  await go('k=*22222&print=weave&marks=0', 'weave');
  p = await parts();
  ok(p && p.nF === 5 && p.classes.length === 5 && coloursOf(p).length === 5 && !coloursOf(p).includes(GRAY) && p.classes.every((c) => c.own === 0) && p.ok && p.bands === 5 && p.crossings === 5,
    'the pentagon of right angles ∗22222: its five sides are five bands in five colours, none of them gray, none crossing its own colour; as a Kagome weave, five bands and five crossings', p ? `(${coloursOf(p).join(' ')}; ${p.ok ? p.bands + ' bands, ' + p.crossings + ' crossings' : p.reason})` : '');
  // -- no right angle (∗3333): the bands run through the inside, in the colours of the corners they part
  await go('k=*3333&print=weave&marks=0', 'weave');
  p = await parts();
  ok(p && p.nF === 4 && p.classes.length >= 2 && coloursOf(p).includes(BLUE) && coloursOf(p).includes(PURPLE) && !coloursOf(p).includes(GRAY) && p.classes.every((c) => !c.mirror && c.own === 0) && p.ok,
    '∗3333, a square with no right angle: its two short bands run through the inside, blue and purple by the corners they part, and it can be drawn as a Kagome weave', p ? `(${p.classes.map((c) => c.color).join(', ')}; ${p.ok ? 'it can' : p.reason})` : '');
  // -- a cone point inside a ring of mirrors (3∗22): a band along the mirror stays gray there, as it was
  await go('k=3*22&print=weave&marks=0', 'weave');
  p = await parts();
  { const m3 = p ? p.classes.filter((c) => c.mirror) : [], in3 = p ? p.classes.filter((c) => !c.mirror) : [];
    ok(p && p.nF === 3 && m3.length >= 1 && m3.every((c) => c.color === GRAY) && in3.length >= 1 && in3.every((c) => c.color !== GRAY) && p.classes.every((c) => c.own === 0),
      'on 3∗22, a cone point inside a ring of two corners, the band along the mirror stays gray (it and the band round the cone point part the same features, and cross): only on a polygon with no cone point does a side take a colour', p ? `(${p.classes.map((c) => c.color + (c.mirror ? ' along the mirror' : '')).join(', ')})` : ''); }
  // -- under its sliders ∗2223's colours stay: the Twist of a polygon is none, its Length moves the sides
  await go('k=*2223&print=weave&marks=0', 'weave');
  {
    const cols0 = coloursOf(await parts()).sort().join();
    const r = await W.evaluate(async () => {
      const el = document.querySelectorAll('.card input[type=range]')[0];
      if (!el) return { none: true };
      const lo = Number(el.min), hi = Number(el.max), seen = new Set(); let gray = 0, steps = 0;
      for (let i = 0; i <= 24; i++) {
        el.value = String(lo + ((hi - lo) * i) / 24); el.dispatchEvent(new Event('input', { bubbles: true }));
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        const p = window.orbiflow.weaveParts(); if (!p) continue;
        steps++;
        for (const c of p.classes) { seen.add(String(c.color)); if (String(c.color).toLowerCase() === '#56646f') gray++; }
      }
      el.dispatchEvent(new Event('change', { bubbles: true }));
      return { steps, gray, seen: [...seen].sort().join(), print: window.orbiflow.state().print };
    });
    ok(r.none || (r.steps >= 20 && r.gray === 0 && r.print === 'weave'), 'and under the slider of its cut, end to end, no band of ∗2223 turns gray and the print stays', r.none ? '(it has no slider)' : `(${r.steps} steps; colours seen: ${r.seen}; at rest: ${cols0})`);
  }
  await ctx.close();
}, 10);

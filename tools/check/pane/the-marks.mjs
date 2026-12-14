import { section, errors, ok, open, mainTab, rest } from '../harness.mjs';

// ---- the marks
section('the marks', async () => {
  const phone = { viewport: { width: 448, height: 900 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
  const { ctx: xc, page: P } = await open(phone, 'k=2345', true, true);
  await rest(P);
  const marks = () => P.evaluate(() => window.orbiflow.marks());
  const inkAt = (b) => P.evaluate((b) => { const c = document.getElementById('c2'), k = c.width / c.clientWidth, h = Math.ceil(2.1 * b.r * k), x0 = Math.round(b.x * k) - h, y0 = Math.round(b.y * k) - h, d = c.getContext('2d').getImageData(x0, y0, 2 * h + 1, 2 * h + 1).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 60 && d[i] + d[i + 1] + d[i + 2] < 300) n++; return n / (k * k); }, b);
  const areaOf = (n, r) => (n === 2 ? (4 / 3) * 1.25 * r * 0.95 * r * 0.5 * 2 : (n / 2) * (r * (n === 3 ? 1.25 : 1.08)) ** 2 * Math.sin((2 * Math.PI) / n));
  let m = await marks();
  ok([2, 3, 4, 5].every((n) => m.n[n] >= 1 && m.big[n]) && Object.keys(m.n).length === 4, 'the pattern of 2345 marks its four cone points as crystallographers do: lenses, triangles, squares and pentagons', `(${[2, 3, 4, 5].map((n) => (m.n[n] || 0) + ' of order ' + n).join(', ')}; ${m.dots} too small for a shape, as dots)`);
  { const got = [];
    for (const n of [2, 3, 4, 5]) { const b = m.big[n]; got.push(`${n}: ${(await inkAt(b)).toFixed(0)} of ${areaOf(n, b.r).toFixed(0)}`); }
    const fine = got.every((t) => { const [a, b] = t.split(': ')[1].split(' of ').map(Number); return a > 0.8 * b && a < 1.25 * b; });
    const faint = await P.evaluate((b) => { const c = document.getElementById('c2'), k = c.width / c.clientWidth; return c.getContext('2d').getImageData(Math.round(b.x * k), Math.round(b.y * k), 1, 1).data[3] / 255; }, m.big[4]);
    ok(fine && [2, 3, 4, 5].every((n) => m.big[n].r <= 5.01), 'each is drawn in its own shape: the ink of the largest of each is that shape\'s area, and none is more than 5 px in radius', `(${got.join('; ')} px²)`);
    ok(faint > 0.4 && faint < 0.6, 'and they are quiet: at half strength', `(${faint.toFixed(2)} of the ink)`);
  }
  await P.evaluate(() => { location.hash = 'k=3333'; }); await P.waitForFunction(() => window.orbiflow.state().sig === '3333'); await rest(P);
  m = await marks();
  ok(m.n[3] >= 8 && Object.keys(m.n).length === 1 && m.big[3].r > 3.5, 'on 3333 every mark is a triangle', `(${m.n[3]} triangles, the largest ${m.big[3].r.toFixed(1)} px)`);
  await P.evaluate(() => { location.hash = 'k=33*23'; }); await P.waitForFunction(() => window.orbiflow.state().sig === '33*23'); await rest(P);
  m = await marks();
  ok(m.n[3] >= 2 && m.n[2] >= 1, 'a mirror\'s corners have their marks too (33∗23: a lens at the corner of order 2, triangles at the cone points and the corner of order 3)', `(${m.n[2] || 0} lenses, ${m.n[3] || 0} triangles)`);
  await P.evaluate(() => { location.hash = 'k=2222'; }); await P.waitForFunction(() => window.orbiflow.state().sig === '2222'); await rest(P);
  m = await marks();
  ok(m.n[2] >= 4 && Object.keys(m.n).length === 1, 'the flat 2222 has a lens at every cone point', `(${m.n[2] || 0} lenses)`);
  await P.evaluate(() => { location.hash = 'k=23i'; }); await P.waitForFunction(() => window.orbiflow.state().sig === '23∞'); await rest(P);
  m = await marks();
  ok(m.n[2] >= 1 && m.n[3] >= 1 && Object.keys(m.n).length === 2, 'a cusp has no such mark: 23∞ has lenses and triangles only', `(${Object.keys(m.n).join(' ')})`);
  await P.evaluate(() => { location.hash = 'k=2345'; }); await P.waitForFunction(() => window.orbiflow.state().sig === '2345'); await rest(P);
  await mainTab(P, 'surface'); await rest(P);
  let g = await P.evaluate(() => [...document.querySelectorAll('#labels3 .fig-label')].map((el) => { const p = el.querySelector('svg.fig-mark path'); return { text: el.textContent, d: p ? p.getAttribute('d') : '' }; }));
  { const corners = g.map((x) => (/Q/.test(x.d) ? 2 : (x.d.match(/L/g) || []).length + 1)).sort().join('');
    ok(g.length === 4 && corners === '2345' && g.every((x) => x.text === ''), 'on the surface a mark stands at every cone point\'s tip: a lens, a triangle, a square and a pentagon, and no name', `(${corners})`);
  }
  await P.tap('#dec'); await rest(P);
  g = await P.evaluate(() => [...document.querySelectorAll('#labels3 .fig-label:not(.is-cut)')].map((el) => { const s = el.querySelector('svg.fig-mark'), r = s && s.getBoundingClientRect(), t = el.getBoundingClientRect(); return { text: el.textContent, mark: !!s, before: !!s && r.left <= t.left + 1 && r.width >= 12 }; }));
  ok(g.length === 4 && g.every((x) => x.mark && x.before && /^[PQRS][2345]$/.test(x.text)), 'with the scissors on its name stands beside the mark', `(${g.map((x) => x.text).join(' ')})`);
  { const before = errors.length;
    await P.evaluate(() => { location.hash = 'k=23i'; }); await P.waitForFunction(() => window.orbiflow.state().sig === '23∞'); await rest(P);
    g = await P.evaluate(() => ({ sig: window.orbiflow.state().sig, main: window.orbiflow.state().main }));
    ok(errors.length === before && g.sig === '23∞' && g.main === 'pattern', 'from there on to a surface with fewer features (23∞, the pattern its main picture again): no error', errors.length > before ? `(${errors[errors.length - 1]})` : '');
  }
  await xc.close();
}, 14);

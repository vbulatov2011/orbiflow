// Which copies of an open funnel show, and which show their level lines, is decided in one place (chart.js,
// funnelView): the 2D painter (disc-paint-2d.js, paintFunnels) and chain-gl's funnel tint (chain-gl-layers.js,
// drawFunnelTintLayer) each wrote the rule out, with the same thresholds (1.5 px, 30 px). The two copies are kept
// below, word for word as they stood (Sun 13 Dec 2026), and the helper must give their answers to the last bit, on
// the funnels of the catalogue's open surfaces and on lines all round, in the three charts. The refactor's audit,
// row disc-05: his typed word of Sun 13 Dec 2026, 13:07, "refactor things without changing functionality".
//
// The 2D painter divides by its own Rpx (disc.js: RpxBase * zoom), the GL by G.Rpx (chartGeom: RpxBase * the clamped
// zoom): the helper is handed the caller's Rpx, so neither has to equal the other.
import test from 'node:test';
import assert from 'node:assert/strict';
import { funnelView, chartGeom } from '../src/chart.js';
import { makeModel, parseSignature } from '../src/model.js';
import { scene } from '../src/pattern.js';
import { CARDS } from '../src/cards-data.js';

const uhpRotN = (G, n) => [G.cosA * n[0] - G.sinA * n[1], G.sinA * n[0] + G.cosA * n[1], n[2]];

/** disc-paint-2d.js paintFunnels, the rule as it stood (isUhp, isKlein and Rpx are the painter's own). */
function rule2d(G, n, Rpx, isUhp, isKlein) {
  let rho, skip = false, showLevels = false;
  if (isUhp) {
    const [, ny, nz] = uhpRotN(G, n), a = nz - ny;
    rho = G.S / Math.max(1e-9, Math.abs(a));
    skip = a < 0 && rho < 1.5;
    showLevels = rho >= 30 || a >= 0;
  } else if (isKlein) {
    rho = Rpx / Math.max(1e-9, Math.hypot(n[0], n[1]));
    skip = rho < 1.5 && n[2] < 0;
    showLevels = rho >= 30 || n[2] >= 0;
  } else {
    rho = Rpx / Math.max(1e-9, Math.abs(n[2]));
    skip = rho < 1.5 && n[2] < 0;
    showLevels = rho >= 30 || n[2] >= 0;
  }
  return { skip, showLevels, rho };
}

/** chain-gl-layers.js drawFunnelTintLayer, the rule as it stood (rho is not kept there: null). */
function ruleGl(G, fn) {
  let nx = fn[0], ny = fn[1], nz = fn[2], showLevels = 0;
  if (G.chartId === 1) {
    nx = G.cosA * fn[0] - G.sinA * fn[1];
    ny = G.sinA * fn[0] + G.cosA * fn[1];
    const a = nz - ny, rhoUhp = G.S / Math.max(1e-9, Math.abs(a));
    if (a < 0 && rhoUhp < 1.5) return { skip: true };
    showLevels = rhoUhp >= 30 || a >= 0 ? 1 : 0;
  } else {
    const denom = G.chartId === 2 ? Math.hypot(nx, ny) : Math.abs(nz);
    const rho = G.Rpx / Math.max(1e-9, denom);
    if (rho < 1.5 && nz < 0) return { skip: true };
    showLevels = rho >= 30 || nz >= 0 ? 1 : 0;
  }
  return { skip: false, showLevels };
}

/** The funnels of the catalogue's open surfaces, as the page's scene lists them, and lines all round. */
function normals() {
  const out = [];
  const sigs = [...new Set(Object.values(CARDS).filter((c) => c.cat === 'funnels-schottky').map((c) => c.ascii || c.sig)), '22f', '2ff', '3*f'];
  for (const sig of sigs) {
    let m;
    try { m = makeModel(parseSignature(sig)); } catch { continue; }
    if (!m || m.kind !== 'H' || m.st.elementary) continue;
    for (const R of [3, 5.5]) for (const l of scene(m, R).funnels || []) out.push(l.n);
  }
  // a line at the distance d from the middle, its nearest point in the direction phi: (cos phi cosh d, sin phi cosh d, sinh d)
  for (let i = 0; i < 160; i++) {
    const phi = (i * 2.399963229728653) % (2 * Math.PI);
    for (const d of [-12, -6.5, -3.2, -1.1, -0.3, -1e-7, 0, 1e-7, 0.3, 1.1, 3.2, 6.5, 12]) out.push([Math.cos(phi) * Math.cosh(d), Math.sin(phi) * Math.cosh(d), Math.sinh(d)]);
  }
  out.push([1, 0, 0], [0, 1, 0], [0, -1, 0], [-0, 1, -0], [0.5, 0.5, 0.5], [1e-12, 1e-12, -1e-12]);
  return out;
}

test('funnelView gives the 2D painter\'s and chain-gl\'s answers to the last bit, in the disc, the half-plane and Klein\'s disc', () => {
  const ns = normals(), seen = new Float64Array(3);
  assert.ok(ns.length > 2000, `${ns.length} normals`);
  let fromScenes = 0, shown = 0, skipped = 0, levels = 0;
  for (const chart of ['disc', 'uhp', 'klein']) for (const [W, H] of [[800, 600], [390, 844], [1366, 1024], [120, 90]]) {
    for (const angle of [0, 0.41, -1.8]) for (const zoom of [0.25, 1, 2.5, 40]) {
      const G = chartGeom(chart, W, H, angle, zoom), isUhp = chart === 'uhp', isKlein = chart === 'klein';
      // (the painter's Rpx: disc.js's RpxBase * D.zoom, which need not be G.Rpx when the zoom is clamped)
      for (const Rpx of [G.Rpx, G.RpxBase * zoom]) for (const n of ns) {
        const what = JSON.stringify({ chart, W, H, angle, zoom, Rpx, n });
        const r = rule2d(G, n, Rpx, isUhp, isKlein);
        funnelView(G, n, Rpx, seen);
        assert.equal(seen[0], r.skip ? 1 : 0, what + ' skip (2D)');
        if (r.skip) { skipped++; continue; }
        shown++;
        assert.equal(seen[1], r.showLevels ? 1 : 0, what + ' showLevels (2D)');
        if (r.showLevels) levels++;
        assert.ok(Object.is(seen[2], r.rho), `${what} rho: ${seen[2]} against ${r.rho}`);
      }
      for (const n of ns) {
        const what = JSON.stringify({ chart, W, H, angle, zoom, n });
        const g = ruleGl(G, n);
        funnelView(G, n, G.Rpx, seen);
        assert.equal(seen[0], g.skip ? 1 : 0, what + ' skip (GL)');
        if (!g.skip) assert.ok(Object.is(seen[1], g.showLevels), what + ' showLevels (GL)');
      }
    }
  }
  fromScenes = ns.length - 160 * 13 - 6;
  assert.ok(fromScenes > 50, `${fromScenes} funnels from the scenes`);
  assert.ok(skipped > 1000 && shown > 1000 && levels > 1000 && shown - levels > 1000, `the cases reach every answer: ${skipped} skipped, ${shown} shown, ${levels} with levels`);
});

test('funnelView writes [skip, showLevels, rho] into the array it is given, and returns it', () => {
  const G = chartGeom('uhp', 800, 600, 0.3, 1), out = new Float64Array(3);
  assert.equal(funnelView(G, [0.2, 0.9, 0.4], G.Rpx, out), out);
  for (const v of out.subarray(0, 2)) assert.ok(v === 0 || v === 1);
  assert.ok(out[2] > 0);
});

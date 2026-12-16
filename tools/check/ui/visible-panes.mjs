import { contextOf, pick } from '../../lib/devices.mjs';
import { base, errors, ok, openBare, rest, section, waitFrames } from '../harness.mjs';

// n-1214-091733 / n-1214-131537. The same Cut can expose one or both
// canvases. The fullscreen class can cover a pane that is still drawing.
section('Visible panes in visual telemetry across Cut, fullscreen and the catalog', async () => {
  if (!['127.0.0.1', 'localhost'].includes(new URL(base).hostname)) throw new Error('Local build required');
  const err0 = errors.length;
  const scrolls = 'k=oooo&p=aAe.bBf.cCg.dDh.efi.igh&c=2_0_1_o0/2_0_2_o1/2_0_3_o2/2_0_4_o3/3.6_0_0/3.6_0_0/3.6_0_0/3.6_0_0/3.6_0_0&print=scrolls&marks=0&v=3_-0.8243916748_0.7416255448_-2.9318342775&eye=3.113_0.282_0.91_1.063';
  for (const device of pick('pixel-10,ipad-chrome')) {
    const { ctx, page } = await openBare(contextOf(device), scrolls + '&dec=1', true, { shipped: true });
    try {
      const split = device.id === 'ipad-chrome';
      const check = async (label, panes) => {
        await waitFrames(page, 3);
        // Separate the transition from the new layout's own observation.
        await page.evaluate(() => {
          const log = window.orbiflow.skipLog;
          if (log.getEndpoint() !== '') throw new Error('Expected local telemetry only');
          log.flush('marker');
        });
        await waitFrames(page, 3);
        const seen = await page.evaluate(() => {
          const e = window.orbiflow.skipLog.flush('marker');
          return { panes: e.diagnostics.visiblePanes, cut: e.decomposing,
            vp: e.device.vp, actual: innerWidth + 'x' + innerHeight };
        });
        ok(seen.panes === panes && seen.vp === seen.actual && seen.cut,
          device.id + ' ' + label + ' shows ' + panes, JSON.stringify(seen));
      };
      await check('Scrolls', split ? 'both' : 'pattern');
      await page.tap('#full-btn');
      await page.waitForSelector('html.full');
      await check('fullscreen Scrolls', 'pattern');
      await page.tap('#full-exit');
      await page.tap('#tab-surface');
      await check('Surface', split ? 'both' : 'surface');
      await page.tap('#full-btn');
      await page.waitForSelector('html.full');
      await check('fullscreen Surface', 'surface');
      await page.tap('#full-exit');
      await page.tap('#famous-key');
      await page.waitForSelector('#famous[open]');
      await check('catalog', 'covered');
    } finally { await ctx.close(); }
  }
  ok(errors.length === err0, 'pane recording produces no browser errors', errors.slice(err0).join(' '));
});

section('Visible panes in a settled Cut recording', async () => {
  if (!['127.0.0.1', 'localhost'].includes(new URL(base).hostname)) throw new Error('Local build required');
  const handle = 'k=o**&p=aAd.dbc&c=2_0_1_o0/2.4_0_2_m0/2.4_0_3_m1/3.6_0_0&print=chain&marks=0&v=0_0.3863447319_0.5149846874_1.746038839&eye=-0.288_0.341_1_0.108&s=aA&tab=surface';
  // The link saved with the note and the second cut used for the
  // mesh regression expose different numbers of measurable inner joins.
  for (const [label, hash, expected] of [
    ['reported', handle, 1], ['comparison', handle.replace('3.6_0_0', '3.6_-0.226_4'), 2],
  ]) {
    const { ctx, page } = await openBare(contextOf(pick('laptop')[0]), hash, true, { shipped: true });
    try {
      await rest(page);
      await page.waitForTimeout(300); // the settled mesh check is deferred by 100 ms
      const result = await page.evaluate(() => {
        const e = window.orbiflow.skipLog.flush('marker'), d = e.diagnostics;
        return { cut: e.decomposing, panes: d.visiblePanes, ends: d.cutBands?.handleEnds,
          selection: d.cutBands?.selection, sampled: window.orbiflow.stage.cutBandInfo()?.handleEnds };
      });
      ok(result.cut && result.panes === 'both' && result.ends === result.sampled &&
        result.ends === expected && result.selection === 'aA',
        label + ' Cut ties the sampled ends to the visible handle', JSON.stringify(result));
      if (process.env.ORBIFLOW_CUT_SHOTS) await page.locator('#slot-main').screenshot({
        path: process.env.ORBIFLOW_CUT_SHOTS + '/' + label + '.png', scale: 'css' });
    } finally { await ctx.close(); }
  }
});

// n-1215-172220-1. Read the actual sealed record. A grade from a
// different chart or the configured step budget alone is insufficient.
section('Upper half-plane edge fold telemetry for Jets and Fluid', async () => {
  if (!['127.0.0.1', 'localhost'].includes(new URL(base).hostname)) throw new Error('Local build required');
  for (const device of pick('pixel-10,laptop')) {
    const print = device.id === 'pixel-10' ? 'jets' : 'fluid';
    const hash = 'k=*iii&p=k0-k1-k2&c=&chart=uhp&print=' + print + '&tc=p3.012.021.102_t2.0.0.1&v=0_-1.6072524974_3.2640773756_0.0013939535';
    const { ctx, page } = await openBare(contextOf(device), hash, true, { shipped: true });
    try {
      await page.waitForFunction(() => window.orbiflow?.fidelity.get().uhpFold?.views > 0);
      await waitFrames(page, 3);
      const state = await page.evaluate(() => {
        const log = window.orbiflow.skipLog;
        if (log.getEndpoint() !== '') throw new Error('Expected local telemetry only');
        const e = log.flush('marker');
        return [e.chart, e.print, e.diagnostics.visiblePanes, e.frames, e.fidelity.uhpFold];
      });
      const [chart, kind, panes, frames, m] = state;
      ok(chart === 'uhp' && kind === print && ['both', 'pattern'].includes(panes) && frames > 0 &&
        m?.periodPx > 0 && m.limit > 0 && m.n === 10 && m.left + m.right + m.unknown === 0,
        device.id + ' records the reduced period and checks both edges on ' + print, JSON.stringify(state));
    } finally { await ctx.close(); }
  }
});

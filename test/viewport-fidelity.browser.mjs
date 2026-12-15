// Explicit opt-in for the mini: node test/viewport-fidelity.browser.mjs --probe [index.html].
// The address from n-1214-100751 visits the half-plane and then the disc. Exercise the same
// failure with a shifted stage, a renderer slid within the stage and a shifted fixed window.
// No live host, real browser profile, physical device or telemetry ingestion.
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { contextOf, pick } from '../tools/lib/devices.mjs';
import { loadPlaywright, resolveChromeBin } from '../tools/lib/playwright.mjs';

const hash = '#k=i*i&p=f0-f0t-k0&c=&chart=uhp&print=jets&tc=c2.0.1&v=0_1.8348046565_0.8431918694_-1.375364891&z=1.09&eye=-0.247_0.3_1_-2.81';

async function probe(browser, url, device) {
  const page = await browser.newPage({ ...contextOf(device), offline: true, serviceWorkers: 'block' });
  try {
    await page.goto(url + hash);
    await page.waitForFunction(() => window.orbiflow?.state().chart === 'uhp' && window.orbiflow.state().print === 'jets');
    const settle = async () => {
      // Give both delayed observations time to run, with a rendered frame at each end.
      await page.evaluate(() => new Promise(done => requestAnimationFrame(() => setTimeout(() => requestAnimationFrame(done), 600))));
      const faults = await page.evaluate(() => window.orbiflow.fidelity.get().anomalies.filter(a => a.kind === 'viewport-clip'));
      assert.deepEqual(faults, []);
    };
    const shifted = async (selector, dy, source, pane) => {
      await page.evaluate(({ selector, dy }) => {
        window.orbiflow.fidelity.reset();
        const node = document.querySelector(selector);
        if (!node || !node.checkVisibility({ visibilityProperty: true })) throw Error('missing visible ' + selector);
        node.style.transform = 'translateY(' + dy + 'px)';
        // The reported shift remained in the next chart. Leave it in place across that switch.
        if (selector === '#stage2') window.orbiflow.setChart('disc');
      }, { selector, dy });
      const handle = await page.waitForFunction(() => window.orbiflow.fidelity.get().anomalies.find(a => a.kind === 'viewport-clip'), null, { timeout: 5000 });
      const hit = await handle.jsonValue();
      assert.equal(hit.source, source);
      assert.equal(hit.pane, pane);
      assert.equal(hit.edge, dy > 0 ? 'bottom' : 'top');
      assert.equal(hit.direction, 'overflow');
      assert.equal(hit.topPx, -dy);
      assert.equal(hit.bottomPx, dy);
      assert.equal(hit.offsetPx, Math.abs(dy));
      assert.ok(hit.score > hit.thresh);
      assert.equal(await page.evaluate(() => window.orbiflow.fidelity.get().events.filter(e => e.kind === 'viewport-clip').length), 1);
      console.log(device.id, selector, hit.pane, hit.source, hit.edge, hit.offsetPx);
      await page.evaluate(selector => {
        document.querySelector(selector).style.transform = '';
        window.orbiflow.fidelity.reset();
      }, selector);
      await settle();
    };
    await settle();
    assert.ok(await page.evaluate(() => window.orbiflow.fidelity.get().patternViewportFits > 0));
    if (device.id === 'laptop') {
      await page.setViewportSize(pick('laptop-frame')[0].viewport);
      await settle();
      await page.setViewportSize(device.viewport);
      await settle();
    }
    await shifted('#stage2 .fluid-gl', 52, 'canvas', 'pattern');
    await shifted('#stage2', 64, 'stage', 'pattern');
    await page.waitForFunction(() => window.orbiflow.state().chart === 'disc');
    await settle();
    await shifted('#stage2 .fluid-gl', -48, 'canvas', 'pattern');
    await page.evaluate(() => window.orbiflow.setMain('surface'));
    await page.waitForFunction(() => document.querySelector('#slot-main > #stage3'));
    await settle();
    if (await page.evaluate(() => getComputedStyle(document.querySelector('#slot-main')).position === 'fixed')) {
      await shifted('#slot-main', 72, 'viewport', 'surface');
    } else await shifted('#stage3', 72, 'stage', 'surface');
    if (device.id === 'laptop') {
      await page.evaluate(() => window.orbiflow.setDecompose(true));
      await page.waitForFunction(() => document.querySelector('#slot-small > .stage')?.checkVisibility({ visibilityProperty: true }), null, { timeout: 5000 });
      await settle();
      await page.evaluate(() => {
        window.orbiflow.fidelity.reset();
        document.querySelector('#stage2').style.transform = 'translateY(52px)';
        document.querySelector('#stage3').style.transform = 'translateY(-44px)';
      });
      await page.waitForFunction(() => window.orbiflow.fidelity.get().events.filter(e => e.kind === 'viewport-clip').length >= 2, null, { timeout: 5000 });
      const both = await page.evaluate(() => window.orbiflow.fidelity.get().events
        .filter(e => e.kind === 'viewport-clip').map(e => [e.pane, e.edge, e.direction, e.offsetPx]).sort());
      assert.deepEqual(both, [['pattern', 'bottom', 'overflow', 52], ['surface', 'top', 'overflow', 44]]);
      console.log(device.id, 'split', both);
    }
  } finally { await page.close(); }
}

if (process.argv[2] === '--probe') {
  const { chromium } = await loadPlaywright();
  const executablePath = resolveChromeBin();
  if (process.platform === 'darwin' && !executablePath?.includes('Chrome for Testing')) throw Error('Use CHROME_BIN for Chrome for Testing');
  const browser = await chromium.launch({ executablePath, headless: true });
  try {
    const url = pathToFileURL(process.argv[3] || 'docs/index.html').href;
    for (const device of pick('laptop,laptop-frame,pixel-10')) await probe(browser, url, device);
  } finally { await browser.close(); }
}

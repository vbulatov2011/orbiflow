// node test/disc-rim-gap.browser.mjs --probe docs/index.html
// Offline. Exercise the actual 2D reference, WebGL shutter and two asynchronous reads.
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { contextOf, pick } from '../tools/lib/devices.mjs';
import { loadPlaywright, resolveChromeBin } from '../tools/lib/playwright.mjs';

const poses = ['0_-1.6257470437_0.4013664723_2.8979935651', '0_-0.9387009834_0.3268607534_-0.3980460749'];

async function check(browser, url, deviceName, print, theme, pose) {
  const page = await browser.newPage({ ...contextOf(pick(deviceName)[0], { colorScheme: theme }),
    offline: true, serviceWorkers: 'block' });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const events = () => page.evaluate(() => window.orbiflow.fidelity.get().anomalies.filter(a => a.kind === 'disc-rim-gap'));
  try {
    await page.goto(url + '#k=*642&p=k0-k1-k2&c=&print=' + print + '&v=' + poses[pose]);
    await page.waitForFunction(p => window.orbiflow?.state().print === p, print);
    await page.waitForTimeout(1350);
    assert.equal((await events()).length, 0, 'a stationary picture has no motion gap');
    const box = await page.locator('#stage2').boundingBox();
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    const r = await page.evaluate(() => window.orbiflow.disc.Rpx());
    for (let i = 0; i < 2 && !(await events()).length; i++) {
      await page.mouse.move(x - r / 6, y);
      await page.mouse.down();
      await page.mouse.move(x + r * .18, y + r * .26, { steps: 58 });
      await page.mouse.up();
      await page.waitForTimeout(520);
    }
    const hits = await events();
    const reports = await page.evaluate(() => {
      const log = window.orbiflow.skipLog;
      log.flush('manual');
      return log.list().flatMap(e => e.anomalies ?? []).filter(a => a.kind === 'disc-rim-gap');
    });
    console.log(deviceName, print, theme, pose, hits.map(a =>
      [a.source, a.restGapPx, a.gapPx, a.arcFraction, a.samples]), 'in episodes', reports.length);
    assert.equal(errors.length, 0, errors[0]);
    for (const h of hits) {
      assert.equal(h.source, print);
      assert.ok(h.gapPx > h.restGapPx && h.samples === 32 && h.arcFraction > .6);
      assert.ok(reports.some(a => a.gapPx === h.gapPx && a.arcFraction === h.arcFraction));
    }
    return hits.length;
  } finally { await page.close(); }
}

if (process.argv[2] === '--probe') {
  const { chromium } = await loadPlaywright();
  const browser = await chromium.launch({ executablePath: resolveChromeBin(), headless: true });
  try {
    const url = pathToFileURL(process.argv[3] || 'docs/index.html').href;
    let reproduced = 0;
    for (const [d, print, theme, i] of [
      ['ipad-chrome','clocks','dark',0], ['ipad-chrome','clocks','dark',1],
      ['laptop','clocks','light',0], ['pixel-9','clocks','dark',0],
      ['ipad-chrome','scrolls','light',1], ['ipad-chrome','chain','dark',1],
    ]) {
      const n = await check(browser, url, d, print, theme, i);
      if (d === 'ipad-chrome' && print === 'clocks') reproduced += n;
      if (print === 'chain') assert.equal(n, 0);
    }
    assert.ok(reproduced > 0, 'the narrow moving strip at the reported Clocks poses is visible to the meter');
  } finally { await browser.close(); }
}

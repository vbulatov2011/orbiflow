// node tools/check-historical-surfaces.mjs
// The cases are every entry, every filter, every screen and every distinct app
// destination in the published HTML. Load the app locally with the linked hash.
import assert from 'node:assert/strict';
import { loadPlaywright, resolveChromeBin } from './lib/playwright.mjs';
import { DEVICES, contextOf } from './lib/devices.mjs';
import { classifySignature, parseSignature, sigTextOf } from '../src/signature.js';

const timeline = new URL('../docs/historical-surfaces/index.html', import.meta.url);
const app = new URL('../docs/index.html', import.meta.url);
const browser = await (await loadPlaywright()).chromium.launch({
  executablePath: resolveChromeBin(), args: ['--enable-webgl', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'],
});
const errors = [], hashes = new Set();
try {
  for (const device of DEVICES) {
    const page = await browser.newPage(contextOf(device, { colorScheme: 'light' }));
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(timeline.href);
    const press = locator => device.touch ? locator.tap() : locator.click();
    const fits = async () => assert.ok(await page.evaluate(() =>
      document.documentElement.scrollWidth <= innerWidth &&
      [...document.querySelectorAll('a,button')].every(el => !el.offsetWidth || el.offsetHeight >= 44)
    ), device.id);
    await fits();
    const rows = await page.locator('li').evaluateAll(items => items.map(item => ({
      id: item.id, geometry: item.dataset.geometry, symbol: item.querySelector('code').textContent,
      source: item.querySelector('.source').href,
      models: [...item.querySelectorAll('.primary,.quotient')].map(a => [a.href, a.textContent]),
    })));
    assert.ok(rows.length && new Set(rows.map(row => row.id)).size === rows.length);
    for (const { id, geometry, symbol, source, models } of rows) {
      assert.match(source, /^https:\/\//);
      assert.ok(models.length, id);
      for (const [i, [href, label]] of models.entries()) {
        const { hash } = new URL(href);
        assert.equal(href, 'https://yaroslavvb.github.io/orbiflow/' + hash);
        const sig = parseSignature(new URLSearchParams(hash.slice(1)).get('k'));
        assert.equal(sig.error, undefined, id);
        assert.equal(sigTextOf(sig), i ? label.split(' ').at(-1) : symbol.replace('∗', '*'), id);
        assert.equal(classifySignature(sig).kind, geometry[0].toUpperCase(), id);
        hashes.add(hash);
      }
    }
    const drawn = await page.locator('canvas').evaluateAll(plates => plates.filter(c =>
      c.getAttribute('aria-label') && c.getContext('2d').getImageData(0, 0, c.width, c.height).data.some(n => n)
    ).length);
    assert.equal(drawn, rows.length + 1, device.id);
    await press(page.locator('#key'));
    assert.ok(await page.locator('#notation').isVisible());
    await fits();
    await page.keyboard.press('Escape');
    assert.ok(await page.locator('#notation').isHidden());
    for (const filter of await page.locator('nav a').all()) {
      const hash = await filter.getAttribute('href');
      await press(filter);
      await page.waitForFunction(h => location.hash === h && document.querySelector('nav [aria-current]')?.hash === h, hash);
      const expected = rows.filter(r => hash === '#all' || hash === '#' + r.geometry);
      assert.ok(expected.length, hash);
      assert.deepEqual(await page.locator('li:visible').evaluateAll(els => els.map(e => e.id)), expected.map(r => r.id));
      await fits();
    }
    console.log(device.id, rows.length, 'surfaces');
    const last = await page.evaluate(() => location.hash);
    await press(page.locator('#back'));
    assert.ok(await page.evaluate(h => scrollY === 0 && location.hash === h, last), device.id);
    await page.close();
  }
  for (const hash of hashes) {
    const page = await browser.newPage(contextOf(DEVICES[0]));
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(app.href + hash);
    await page.waitForFunction(() => window.orbiflow?.state()?.sig);
    const view = await page.evaluate(() => {
      const { sig, main, print, chart } = window.orbiflow.state();
      return { sig, main, print, chart, unfolded: window.orbiflow.unfold.state().open };
    });
    const params = new URLSearchParams(hash.slice(1));
    assert.equal(view.sig, sigTextOf(parseSignature(params.get('k'))), hash);
    assert.equal(view.main, params.get('tab') || 'pattern', hash);
    for (const key of ['chart', 'print']) if (params.has(key)) assert.equal(view[key], params.get(key), hash);
    if (params.has('unf')) assert.ok(view.unfolded, hash);
    await page.close();
  }
  assert.deepEqual(errors, []);
  console.log(hashes.size, 'distinct app views');
} finally {
  await browser.close();
}

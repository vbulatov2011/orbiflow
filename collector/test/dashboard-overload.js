import assert from 'node:assert/strict';
import path from 'node:path';

// The local dashboard harness supplies all successful replies. Step only
// the browser's clock, so the backoff never has to run against a real D1.
export async function checkOverload({ context, baseUrl, phone, laptop, screenshotDir }) {
  const page = await context.newPage();
  const errors = [], calls = [];
  const paths = () => calls.map(u => u.pathname);
  const status = kind => page.locator('#conn-pill[data-state="' + kind + '"]').waitFor();
  const rows = page.locator('#tab-panel-operations tr[data-inspect-id]');
  const refresh = () => page.click('#refresh-now-btn');
  const busy = 'D1_ERROR: D1 DB is overloaded. Too many resources consumed within a 10 second window.';
  let mode = 'cold';
  let release;
  const hold = new Promise(resolve => { release = resolve; });
  page.on('pageerror', e => errors.push(e.message));
  await page.route('**/api/**', async route => {
    const u = new URL(route.request().url());
    calls.push(u);
    if (mode === 'cold' && u.pathname === '/api/summary') {
      return route.fulfill({ status: 500, json: { ok: false, error: busy } });
    }
    if (mode === 'slow' && u.pathname === '/api/summary') await hold;
    if (mode === 'busy') {
      return route.fulfill({ status: 503, headers: { 'Retry-After': '60' }, json: { ok: false, error: busy } });
    }
    if (mode === 'snapshot' && u.pathname === '/api/summary') {
      return route.fulfill({ headers: { 'X-Telemetry-Stale': '1' }, json: { kpis: { totalEpisodes: 23 } } });
    }
    return route.continue();
  });
  try {
    await page.clock.install();
    await page.setViewportSize(phone.viewport);
    await page.goto(baseUrl);
    await status('stale');
    assert.deepEqual(paths(), ['/api/episodes', '/api/summary']);
    assert.equal(await rows.count(), 4);
    assert.equal(await page.isVisible('#kpi-grid'), false);
    assert.match(await page.textContent('#conn-text'), /Operations only/);
    assert.match(await page.textContent('#retry-note'), /Retrying/);
    for (const profile of [phone, laptop]) {
      await page.setViewportSize(profile.viewport);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), profile.id);
      await page.locator('.topbar').screenshot({ path: path.join(screenshotDir, 'retry-' + profile.id + '.png') });
    }
    await refresh();
    assert.equal(calls.length, 2, 'no manual overload loop');

    mode = 'ok';
    await page.clock.fastForward(16000);
    await status('live');
    assert.equal(await page.textContent('#kpi-ops'), '4');
    assert.deepEqual(paths(), ['/api/episodes', '/api/summary', '/api/episodes', '/api/summary']);
    calls.length = 0;
    await page.selectOption('#ops-sort', 'skips');
    await status('live');
    assert.deepEqual(paths(), ['/api/episodes'], 'page sorting reuses the summary');
    await page.click('#load-swipes');
    await page.waitForSelector('#tab-panel-swipes table');
    assert.deepEqual(paths(), ['/api/episodes', '/api/swipes']);
    assert.equal(calls[1].searchParams.get('includeCorpus'), '1');
    await page.click('[data-tab="operations"]');

    mode = 'busy';
    calls.length = 0;
    await refresh();
    await status('stale');
    assert.equal(await rows.count(), 4);
    assert.equal(await page.textContent('#kpi-ops'), '4');
    assert.match(await page.textContent('#conn-text'), /cached/);
    assert.equal(calls[0].searchParams.get('_live'), '1');
    await page.clock.fastForward(30000);
    assert.deepEqual(paths(), ['/api/episodes'], 'respect Retry-After');
    mode = 'ok';
    await page.clock.fastForward(31000);
    await status('live');

    mode = 'snapshot';
    await refresh();
    await status('stale');
    assert.equal(await page.textContent('#kpi-ops'), '23');
    mode = 'slow';
    calls.length = 0;
    await page.click('#app-pills [data-app="orbiflow"]');
    assert.equal(await page.isVisible('#kpi-grid'), false, 'old totals cannot follow a changed filter');
    assert.equal(await rows.count(), 0, 'old rows cannot follow a changed filter');
    const pending = page.waitForRequest(r => new URL(r.url()).pathname === '/api/summary');
    await page.clock.fastForward(16000);
    await pending;
    await rows.first().waitFor();
    assert.equal(await page.isVisible('#kpi-grid'), false, 'rows are available while summary loads');
    await page.click('#window-pills [data-window="24h"]');
    await page.click('#window-pills [data-window="1h"]');
    await refresh();
    assert.deepEqual(paths(), ['/api/episodes', '/api/summary'], 'filter requests do not overlap');
    mode = 'ok';
    release();
    await status('live');
    assert.deepEqual(paths(), ['/api/episodes', '/api/summary', '/api/episodes', '/api/summary']);
    for (const u of calls.slice(-2)) assert.equal(u.searchParams.get('window'), '1h');
    assert.deepEqual(errors, []);
  } finally {
    release();
    await page.close();
  }
}

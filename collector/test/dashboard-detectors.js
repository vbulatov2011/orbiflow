import assert from 'node:assert/strict';
import path from 'node:path';

// Run within the dashboard harness so these assertions use the same browser,
// viewport profiles and mock data as the inspector and the other filters.
export async function checkDetectorFilters({ page, requests, phone, laptop, screenshotDir }) {
  const kinds = ['local-figure-pop', 'viewport-clip', 'feature-label-jump', 'surface-faceting',
    'cut-band-jagged', 'surface-alias-risk', 'disc-rim-gap', 'pan-drift'];
  const waitOps = n => page.waitForFunction(n => document.getElementById('kpi-ops').textContent.trim() === String(n), n);
  for (const kind of kinds) {
    assert.equal(await page.locator(`#filter-anomaly option[value="${kind}"]`).count(), 1);
    assert.equal(await page.locator(`#kpi-anomalies-sub [data-anomaly-kind="${kind}"]`).count(), 1);
  }

  for (const kind of ['clocks-copies', 'scrolls-copies']) {
    assert.equal(await page.locator(`#filter-anomaly option[value="${kind}"]`).count(), 0);
    const option = page.locator(`#filter-anomaly option[value="pop:${kind}"]`);
    assert.match(await option.textContent(), /copy change/);
    assert.match(await page.textContent(`#kpi-pops-sub [data-pop-kind="${kind}"]`), /copy change/);
  }
  await page.click('[data-tab="hotspots"]');
  const from = requests.length;
  await page.click('[data-anomaly-kind="surface-alias-risk"]');
  await waitOps(1);
  assert.equal(await page.inputValue('#filter-anomaly'), 'surface-alias-risk');
  assert.equal(await page.getAttribute('[data-tab="operations"]', 'aria-selected'), 'true');
  assert.equal(await page.locator('#tab-panel-operations tr[data-inspect-id="101"]').count(), 1);
  assert.equal(await page.textContent('#kpi-anomalies'), '37', 'Includes co-occurring and unsampled events');
  assert.match(await page.textContent('#kpi-anomalies-sub'), /18 samples by detector/);
  assert.doesNotMatch(await page.getAttribute('#kpi-anomalies', 'class'), /sev-crit/);
  assert.match(await page.textContent('#kpi-anomalies-sub'), /All events in 1 episode\b/);
  assert.match(await page.textContent('#kpi-anomalies-sub summary'), /7 more detectors/);
  await page.click('#kpi-anomalies-sub summary');
  assert.equal(await page.locator('#kpi-anomalies-sub .kind-link:visible').count(), 18);
  await page.click('#kpi-anomalies-sub summary');
  const urls = requests.slice(from).filter(r => r.path.startsWith('/api/'));
  assert.deepEqual(urls.map(r => r.path).sort(), ['/api/episodes', '/api/summary', '/api/swipes']);
  for (const r of urls) assert.equal(new URLSearchParams(r.query).get('anomalyKind'), 'surface-alias-risk');

  for (const profile of [phone, laptop]) {
    await page.setViewportSize(profile.viewport);
    const detector = page.locator('.filter-panel');
    const counts = page.locator('.kpi-card').filter({ has: page.locator('#kpi-anomalies') });
    for (const panel of [detector, counts]) {
      assert.ok(await panel.evaluate(el => el.scrollWidth <= el.clientWidth && el.getBoundingClientRect().right <= innerWidth),
        `Detector controls and counts fit ${profile.id}`);
    }
    await detector.screenshot({ path: path.join(screenshotDir, `dashboard-detectors-${profile.id}.png`) });
    await counts.screenshot({ path: path.join(screenshotDir, `dashboard-counts-${profile.id}.png`) });
  }

  await page.click('[data-clear-chip="anomalyKind"]');
  await waitOps(4);
  await page.selectOption('#filter-anomaly', 'pan-drift');
  await waitOps(1);
  await page.click('[data-scope="skips"]');
  await page.waitForSelector('[data-clear-chip="scope"]');
  assert.equal(await page.inputValue('#filter-anomaly'), 'pan-drift');
  // The freeze in episode 102 has no skips. Keep the empty selection visible.
  await page.selectOption('#filter-anomaly', 'visual-stall');
  await waitOps(0);
  assert.equal(await page.inputValue('#filter-anomaly'), 'visual-stall');
  assert.equal(await page.locator('#filter-anomaly option[value="white-swath"]').count(), 1);
  await page.click('#reset-filters-btn');
  await waitOps(4);
  assert.equal(await page.inputValue('#filter-anomaly'), '');

  // Pop samples are independently searchable, even for a shared kind.
  await page.click('[data-tab="hotspots"]');
  assert.match(await page.textContent('#tab-panel-hotspots'), /1 Scrolls copy change/);
  const beforePop = requests.length;
  await page.click('#kpi-pops-sub [data-pop-kind="scrolls-copies"]');
  await waitOps(1);
  assert.equal(await page.inputValue('#filter-anomaly'), 'pop:scrolls-copies');
  assert.equal(new URL(page.url()).searchParams.get('popKind'), 'scrolls-copies');
  assert.match(await page.textContent('#active-chips'), /Scrolls copy change/);
  assert.match(await page.textContent('#kpi-pops-sub'), /All pops in 1 episode\b/);
  assert.equal(await page.textContent('#kpi-pops'), '8', 'Preserve other pops in a matching episode');
  assert.match(await page.textContent('#tab-panel-operations tr[data-inspect-id="101"]'), /1 Scrolls copy change/);
  const popUrls = requests.slice(beforePop).filter(r => r.path.startsWith('/api/'));
  assert.deepEqual(popUrls.map(r => r.path).sort(), ['/api/episodes', '/api/summary', '/api/swipes']);
  for (const r of popUrls) {
    const query = new URLSearchParams(r.query);
    assert.equal(query.get('popKind'), 'scrolls-copies');
    assert.ok(!query.has('anomalyKind'));
  }

  await page.reload({ waitUntil: 'networkidle' });
  assert.equal(await page.inputValue('#filter-anomaly'), 'pop:scrolls-copies');
  await Promise.all([
    page.waitForResponse(r => new URL(r.url()).pathname === '/api/export' && new URL(r.url()).searchParams.get('popKind') === 'scrolls-copies'),
    page.click('#copy-brief-btn'),
  ]);
  for (const profile of [phone, laptop]) {
    await page.setViewportSize(profile.viewport);
    const counts = page.locator('.kpi-card').filter({ has: page.locator('#kpi-pops') });
    for (const panel of [counts, page.locator('.filter-panel')]) {
      assert.ok(await panel.evaluate(el => el.scrollWidth <= el.clientWidth && el.getBoundingClientRect().right <= innerWidth),
        `Pop detectors fit ${profile.id}`);
    }
    await counts.screenshot({ path: path.join(screenshotDir, `dashboard-pops-${profile.id}.png`) });
  }
  await page.selectOption('#filter-anomaly', 'pop:wheel-jerk-pop');
  await waitOps(0);
  assert.equal(await page.inputValue('#filter-anomaly'), 'pop:wheel-jerk-pop');
  await page.selectOption('#filter-anomaly', 'viewport-clip');
  await waitOps(1);
  assert.equal(new URL(page.url()).searchParams.get('popKind'), null);
  await page.selectOption('#filter-anomaly', 'pop:viewport-clip');
  await page.waitForSelector('[data-clear-chip="popKind"]');
  assert.equal(new URL(page.url()).searchParams.get('anomalyKind'), null);
  await page.click('[data-clear-chip="popKind"]');
  await waitOps(4);
  assert.equal(new URL(page.url()).searchParams.get('popKind'), null);
}

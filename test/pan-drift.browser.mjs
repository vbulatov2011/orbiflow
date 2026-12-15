// Opt-in offline test. Verify camera evidence and trace persistence through
// the real page in a disposable tab. No telemetry can leave the browser.
// node test/pan-drift.browser.mjs --probe docs/index.html
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { contextOf, pick } from '../tools/lib/devices.mjs';
import { loadPlaywright, resolveChromeBin } from '../tools/lib/playwright.mjs';

async function probe(browser, html, device, hash, gesture, fault = false) {
  const context = await browser.newContext({ ...contextOf(pick(device)[0]), offline: true, serviceWorkers: 'block' });
  try {
    const page = await context.newPage(), errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(html + '#' + hash);
    await page.waitForFunction(() => !!window.orbiflow?.skipLog);
    await page.waitForTimeout(500);
    const { x, y, kind, chart } = await page.evaluate(fault => {
      const api = window.orbiflow, m = api.model(), rect = document.querySelector('#c2').getBoundingClientRect();
      api.skipLog.flush('manual');
      if (fault) {
        // Hold the model camera still. All gestures, time and pacing stay
        // real. Only this throwaway tab gets a missing update.
        const view = m.st.view.slice();
        Object.defineProperty(m.st, 'view', { get: () => view, set() {}, configurable: true });
      }
      const d = api.disc;
      return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2, kind: m.kind,
        chart: m.kind === 'H' ? d.chart : m.kind === 'E' ? d.euclidChart : d.sphereChart };
    }, fault);
    if (gesture === 'wheel') {
      await page.evaluate(async ([x,y]) => {
        const canvas = document.querySelector('#c2');
        for (const deltaX of [52, 32, 24, 12, -12, -24, -32, -52]) {
          canvas.dispatchEvent(new WheelEvent('wheel', { bubbles: true, cancelable: true,
            clientX: x, clientY: y, deltaX, deltaY: deltaX / 4 }));
          await new Promise(r => setTimeout(r, 17));
        }
      }, [x,y]);
    } else {
      await page.mouse.move(x - 40, y - 35);
      await page.mouse.down();
      await page.mouse.move(x + 40, y + 35, { steps: 14 });
      await page.mouse.up();
    }
    await page.waitForTimeout(650);
    const result = await page.evaluate(() => {
      const api = window.orbiflow, log = api.skipLog;
      log.flush('manual');
      const episodes = log.list();
      return {
        stats: episodes.map(e => e.diagnostics?.panDrift).filter(Boolean),
        actions: episodes.filter(e => e.diagnostics?.panDrift?.samples).map(e => e.primaryAction),
        paths: episodes.flatMap(e => (e.trace || []).filter(s => s.wheelPath).map(s => s.wheelPath)),
        hits: episodes.flatMap(e => (e.anomalies || []).filter(a => a.kind === 'pan-drift')),
      };
    });
    const n = result.stats.reduce((s, x) => s + x.samples, 0);
    const wheels = result.stats.reduce((s, x) => s + x.wheelSamples, 0);
    const peak = Math.max(0, ...result.stats.map(x => x.maxErrorPx || 0));
    console.log(device, kind, chart, gesture, fault ? 'camera held' : 'normal', n, wheels, peak, result.hits.length,
      'path lengths', result.paths.map(p => p.length), 'errors', errors.length);
    assert.equal(errors.length, 0, errors[0]);
    assert.ok(n > 0, JSON.stringify(result.stats));
    assert.equal(wheels, gesture === 'wheel' ? n : 0);
    assert.ok(result.actions.includes(gesture), JSON.stringify(result.actions));
    if (gesture === 'wheel') {
      const path = result.paths.flat();
      assert.ok(path.some(p => p[1] > 0) && path.some(p => p[1] < 0), 'both legs of a zero-net gesture');
      if (kind === 'H') {
        const replay = await page.evaluate(async () => {
          const api = window.orbiflow, log = api.skipLog;
          const event = log.list().flatMap(e => e.trace || []).find(s => s.wheelPath);
          const count = api.fidelity.get().anomalies.filter(a => a.kind === 'pan-drift').length;
          const res = await api.repro.run({ trace: [{ ...event, t: 0 }] }, { mount: false });
          return { status: res.status, paused: log.isPaused(), drift: res.replay?.panDrift,
            liveAlerts: api.fidelity.get().anomalies.filter(a => a.kind === 'pan-drift').length, count };
        });
        console.log('offline replay', replay.status, replay.paused, replay.drift?.samples, replay.drift?.maxErrorPx);
        assert.equal(replay.status, 'done');
        assert.equal(replay.paused, true);
        assert.ok(replay.drift?.wheelSamples > 0);
        assert.equal(replay.drift.flagged > 0, fault);
        assert.ok(replay.liveAlerts <= replay.count, 'a replay cannot add real alerts');
      }
    }
    if (fault) {
      assert.ok(result.hits.some(a => a.source === gesture && a.driftPx <= peak &&
        (a.driftPx >= 8 || (a.samples >= 2 && a.driftPx >= 2))));
      if (gesture === 'wheel') assert.ok(peak > 8);
      assert.ok(result.stats.some(x => x.flagged > 0));
    } else {
      assert.equal(result.hits.length, 0);
      assert.ok(peak < 0.1);
    }
  } finally { await context.close(); }
}

async function acrossReports(browser, html) {
  const context = await browser.newContext({ ...contextOf(pick('ipad-chrome')[0]), offline: true, serviceWorkers: 'block' });
  try {
    const page = await context.newPage(), errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(html + '#k=642&p=012&c=&print=jets');
    await page.waitForFunction(() => !!window.orbiflow?.skipLog);
    await page.waitForTimeout(500);
    const [x, y] = await page.evaluate(() => {
      const box = document.querySelector('#c2').getBoundingClientRect();
      window.orbiflow.skipLog.flush('manual');
      return [box.x + box.width/2, box.y + box.height/2];
    });
    await page.mouse.move(x,y);
    await page.mouse.down();
    for (const [dx, last] of [[80, false], [-32, true]]) {
      await page.mouse.move(x + dx, y + 34, { steps: 14 });
      if (last) await page.mouse.up();
      await page.waitForTimeout(250);
      const state = await page.evaluate(() => {
        const e = window.orbiflow.skipLog.flush('marker');
        return { sig:e.sig, duration:e.durationMs, steps:e.trace.map(s=>({ op:s.op, t:s.t,
          dt:s.dt, ptr:s.ptr, events:s.events, actualMs:s.actualMs })), swipes:e.swipes.length };
      });
      console.log('iPad-size pointer', JSON.stringify(state));
      assert.equal(state.sig, '642');
      const motion = state.steps.filter(s => s.op === 'pointer-motion');
      assert.equal(motion.length, 1);
      assert.ok(motion[0].events > 0 && motion[0].t + motion[0].dt <= state.duration + 2);
      assert.equal(motion[0].ptr, 'mouse');
      assert.ok(!state.steps.some(s => s.op === 'drag'));
      assert.equal(state.swipes, 0);
      if (last) assert.equal(motion[0].actualMs, undefined);
      else assert.ok(motion[0].actualMs >= 0);
    }
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
}

if (process.argv[2] === '--probe') {
  const { chromium } = await loadPlaywright();
  const browser = await chromium.launch({ executablePath: resolveChromeBin(), headless: true });
  try {
    const html = pathToFileURL(process.argv[3] || 'docs/index.html').href;
    await acrossReports(browser, html);
    for (const spec of [
      ['laptop','k=*732&print=jets','wheel'],
      ['laptop','k=*732&print=jets','wheel',true],
      ['laptop','k=*732&print=jets','drag',true],
      ['ipad-chrome','k=*642&chart=klein&print=clocks','drag'],
      ['pixel-10','k=*732&chart=uhp&print=chain','drag'],
      ['laptop','k=333&print=jets','wheel'],
      ['laptop','k=432&print=chain&chart=globe','wheel'],
    ]) await probe(browser, html, ...spec);
  } finally { await browser.close(); }
}

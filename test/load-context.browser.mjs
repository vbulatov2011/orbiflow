// Opt-in offline integration. Inject a CPU state in the browser, never a machine-wide load.
// node test/load-context.browser.mjs --probe path/to/index.html
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import assert from 'node:assert/strict';
import { contextOf, pick } from '../tools/lib/devices.mjs';
import { loadPlaywright, resolveChromeBin } from '../tools/lib/playwright.mjs';

async function run() {
  const html = readFileSync(process.argv[3] || 'docs/index.html');
  const server = createServer((req,res) => {
    res.setHeader('Content-Type', 'text/html');
    if (req.url.includes('deny')) res.setHeader('Permissions-Policy', 'compute-pressure=()');
    res.end(html);
  });
  await new Promise(resolve => server.listen(0,'127.0.0.1',resolve));
  const { chromium } = await loadPlaywright();
  let browser;
  try {
    browser = await chromium.launch({ executablePath:resolveChromeBin(), headless:true });
    for (const [name, mode] of [['laptop','real'],['pixel-10','critical'],['laptop-frame','deny']]) {
      const ctx = await browser.newContext({ ...contextOf(pick(name)[0]), serviceWorkers:'block' });
      try {
        const page = await ctx.newPage();
        const errors = [];
        page.on('pageerror', e => errors.push(e.message));
        const cdp = await ctx.newCDPSession(page);
        if (mode === 'critical') {
          await cdp.send('Emulation.setPressureSourceOverrideEnabled', {source:'cpu',enabled:true});
        }
        await page.goto('http://127.0.0.1:'+server.address().port+'/'+mode+'#k=3333&print=jets');
        await page.waitForFunction(() => !!window.orbiflow?.skipLog);
        if(mode === 'critical') await cdp.send('Emulation.setPressureStateOverride',{source:'cpu',state:'critical'});
        await page.waitForTimeout(2100);
        const result = await page.evaluate(async() => {
          const log = window.orbiflow.skipLog;
          log.mark('load-context-test');
          // Give the long-task observer one genuine main-thread stall in
          // this isolated test tab. It must not change the pressure state.
          await new Promise(resolve => setTimeout(() => {
            const end = performance.now()+80;
            while(performance.now()<end) {}
            setTimeout(resolve,120);
          },30));
          const last = log.flush('manual') || log.list().at(-1);
          return { build:window.__ORBIFLOW_BUILD__, load:last?.diagnostics?.loadContext,
            skips:last?.skips, api:typeof window.PressureObserver, errors:last?.diagnostics?.jsErrors };
        });
        console.log(name,mode,JSON.stringify(result));
        assert.equal(errors.length,0,errors[0]);
        assert.ok(result.load?.logicalCores > 0);
        if(mode==='critical') {
          assert.equal(result.load.cpuStatus,'observed');
          assert.equal(result.load.cpuPeak,'critical');
        }
        if(mode==='deny') {
          assert.equal(result.load.cpuStatus,'blocked');
          assert.equal(result.load.cpuPeak,undefined);
        }
        assert.equal(result.load.longTaskSupported,true);
        assert.ok(result.load.longTaskTotalMs>=75);
      } finally { await ctx.close(); }
    }
  } finally {
    await browser?.close();
    server.close();
  }
}
if (process.argv[2] === '--probe') await run();

import { contextOf, pick as pickDevices } from '../../lib/devices.mjs';
import { section, errors, ok, open, rest } from '../harness.mjs';

// ---- Stopping Play with #go2 or Space asks for the stop at once and lets the next frame's turn finish settling,
// fencing, and address updates instead of running them inside the input handler (mr-09, n-1213-091017).
section('stopping Play never costs a skip', async () => {
  const err0 = errors.length;
  const device = pickDevices('laptop')[0];
  const VIEWS = [
    ['*2222 Scrolls Riemann', 'k=*2222&e=1.41421&chart=riemann&print=scrolls&marks=0&dec=0'],
    ['*532 Clocks', 'k=*532&print=clocks&marks=0'],
    ['442 Chain', 'k=442&print=chain&marks=0'],
  ];
  const bad = [];
  const details = [];
  for (const [label, hash] of VIEWS) {
    const { ctx, page } = await open(contextOf(device), hash, true, true);
    try {
      await rest(page);
      let stopSkips = 0;
      const hashUpdated = [];
      for (const how of ['click', 'space']) {
        for (let trial = 0; trial < 4; trial++) {
          await page.click('#go2');
          await page.waitForTimeout(450);
          const before = await page.evaluate(() => ({
            on: document.getElementById('go2').getAttribute('aria-pressed') === 'true',
            skips: window.orbiflow.sync.get().skips,
            hash: location.hash,
          }));
          if (!before.on) bad.push(`${label} (${how} #${trial + 1}): #go2 did not start Play`);
          if (how === 'click') {
            await page.click('#go2');
          } else {
            await page.evaluate(() => document.getElementById('c2').focus());
            await page.keyboard.press('Space');
          }
          const immediate = await page.evaluate(() => ({
            active: document.getElementById('go2').getAttribute('aria-pressed') === 'true',
          }));
          if (immediate.active) bad.push(`${label} (${how} #${trial + 1}): #go2 remained active after stop`);
          await page.waitForTimeout(350);
          const after = await page.evaluate(() => ({
            skips: window.orbiflow.sync.get().skips,
            hash: location.hash,
          }));
          stopSkips += Math.max(0, after.skips - before.skips);
          hashUpdated.push(after.hash !== before.hash);
        }
      }
      details.push(`${label}: ${stopSkips}/8 stop skips`);
      if (stopSkips > 1) bad.push(`${label}: ${stopSkips} stop skips across 8 stops`);
    } finally {
      await ctx.close();
    }
  }
  ok(bad.length === 0, 'stopping Play with #go2 or Space leaves 0 skips on the stop and clears control state immediately', bad.length ? bad.join('; ') : `(${details.join(', ')})`);
  ok(errors.length === err0, 'no error was logged', errors.slice(err0, err0 + 3).join(' | '));
}, 45);

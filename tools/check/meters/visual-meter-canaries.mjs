// One fast-moving view exercises each pair of controls once. The standalone
// runner enumerates the other views, screens and engines on demand.
import { browser, baseFor, ok, section } from '../harness.mjs';
import { ownScreen } from '../helpers/own-screen.mjs';
import { contextOf, pick } from '../../lib/devices.mjs';
import { canaryCells } from '../../lib/canary-cells.mjs';
import { checkCell } from '../../meter-canaries.mjs';

section('Visual meter canaries on a controlled screen', async () => {
  const cell = canaryCells().find(c => c.id === '442-plane-chain-play16');
  const context = await browser.newContext(contextOf(pick('pixel-10')[0]));
  try {
    await context.addInitScript(ownScreen);
    const page = await context.newPage();
    await page.goto(baseFor({ shipped: true }) + '#' + cell.hash);
    const { checks } = await checkCell(page, cell);
    for (const c of checks) ok(!c.problems.length, cell.id + ' ' + c.name, JSON.stringify(c));
  } finally {
    await context.close();
  }
});

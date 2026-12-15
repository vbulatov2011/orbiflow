import path from 'node:path';
import { contextOf, pick as pickDevices } from '../../lib/devices.mjs';
import { browser, errors, here } from '../harness.mjs';

// ---- The Jets by themselves (tools/lib/jets-bench.js): the fluid's engine with the print's jets on it in a page of its
// own, at one of his screens' sizes, asked one of the bench's questions. `flags` are set before the engine is made, so
// that two ways of drawing the same frame can be set side by side; `beside` is a second set, for the questions that draw
// a frame both ways on one fluid.
export const jetsAlone = async (id, theme, what, views, flags = null, beside = null) => {
  const at = 'http://jets.test/';
  const d = pickDevices(id)[0], phone = d.viewport.width < 600, ctx = await browser.newContext(contextOf(d, { colorScheme: theme })), page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route(at + '**', (route) => { const f = path.normalize(new URL(route.request().url()).pathname); return f === '/' ? route.fulfill({ contentType: 'text/html', body: '<!doctype html><body style="margin:0"><div style="position:relative"><canvas id="over"></canvas></div>' }) : route.fulfill({ contentType: 'text/javascript; charset=utf-8', path: path.join(here, '..', f) }); });
  await page.goto(at);
  const rows = await page.evaluate(async ({ what, ...o }) => (await import('/tools/lib/jets-bench.js'))[what](o), { what, views, flags, beside, dpr: d.dpr, dark: theme === 'dark', touch: !!d.touch, size: phone ? [421, 421] : [Math.min(1400, d.viewport.width), Math.min(860, d.viewport.height)], gpu: phone ? 'mobile_mid' : d.touch ? 'tablet_high' : 'desktop_high' });
  await ctx.close(); return rows;
};

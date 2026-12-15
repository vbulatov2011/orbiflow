#!/usr/bin/env node
// link-card.mjs — the picture a pasted link to the page unfolds into (og:image in src/page.template.html).
//
//   npm run build && node tools/link-card.mjs          writes docs/link-card.jpg from the local build
//   node tools/link-card.mjs --view 'k=2223&print=jets' --out /tmp/card.jpg
//
// The picture is the page's own: the pattern in the disc, taken from the running page with its controls hidden, beside
// its name. 1200×630 is the size the link previews of chats and social sites are cut for. They keep a copy by its address: when
// the picture changes and the old one must go, give the file a new name, here and in the template.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadPlaywright, resolveChromeBin } from './lib/playwright.mjs';
import { servePage } from './lib/serve.mjs';

if (process.env.NODE_TEST_CONTEXT) process.exit(0);
const docs = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'docs');
const opt = { view: 'k=*642&print=jets', out: path.join(docs, 'link-card.jpg'), settle: 5000 };
const argv = process.argv.slice(2);
for (let i = 0; i < argv.length; i++) {
  if (argv[i] === '--view') opt.view = String(argv[++i] || '').replace(/^#/, '');
  else if (argv[i] === '--out') opt.out = path.resolve(argv[++i] || '');
  else if (argv[i] === '--settle') opt.settle = Math.max(0, Number(argv[++i]) || 0);
  else { console.error(`unknown argument ${argv[i]}\nusage: node tools/link-card.mjs [--view HASH] [--settle MS] [--out FILE]`); process.exit(2); }
}

const SHOT = 1000;                                         // the window the pattern is taken in, square: the disc fills it
const card = (picture) => `<!doctype html><meta charset="utf-8"><style>
  * { margin: 0; box-sizing: border-box }
  body { width: 1200px; height: 630px; overflow: hidden; position: relative; background: #131318; color: #f4f4f6; font-family: -apple-system, "Helvetica Neue", Arial, sans-serif }
  img { position: absolute; width: 600px; height: 600px; right: 24px; top: 15px; clip-path: circle(48%) }
  div { position: absolute; left: 64px; top: 0; height: 630px; width: 490px; display: flex; flex-direction: column; justify-content: center }
  h1 { font-size: 104px; line-height: 1; font-weight: 700; letter-spacing: -0.035em }
  p { margin-top: 28px; font-size: 37px; line-height: 1.3; color: #b9bac4 }
</style><div><h1>Orbiflow</h1><p>Play with symmetry: flowing patterns, tilings and the surfaces they fold into</p></div><img src="data:image/png;base64,${picture}">`;

const { server, origin } = await servePage(fs.readFileSync(path.join(docs, 'index.html')));
const browser = await (await loadPlaywright()).chromium.launch({ executablePath: resolveChromeBin(), headless: true, args: ['--enable-webgl', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--hide-scrollbars'] });
try {
  const page = await browser.newPage({ viewport: { width: SHOT, height: SHOT }, deviceScaleFactor: 2, colorScheme: 'dark' });
  await page.goto(`${origin}/#${opt.view}&marks=0`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.orbiflow && typeof window.orbiflow.state === 'function');
  await page.evaluate(() => window.orbiflow.setFull(true));
  await page.addStyleTag({ content: 'body * { visibility: hidden !important } canvas:not(#fps-c) { visibility: visible !important }' });
  await page.waitForTimeout(opt.settle);                   // (a fluid print has nothing to show in its first second)
  const picture = (await page.screenshot({ type: 'png' })).toString('base64');
  const sheet = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
  await sheet.setContent(card(picture), { waitUntil: 'load' });
  await sheet.screenshot({ path: opt.out, type: 'jpeg', quality: 88 });
} finally {
  await browser.close();
  server.close();
}
console.log(`wrote ${opt.out} (${Math.round(fs.statSync(opt.out).size / 1024)} KB)`);

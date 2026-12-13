#!/usr/bin/env node
// drawtry.mjs — draw on a built page with a pointer and take stills. WORK IN PROGRESS: deleted with this folder when
// Draw's sections are in tools/check.mjs.
//   node drawtry.mjs <index.html> <out dir> [--devices a,b] [--theme dark|light] --view '<hash>' [--pointer mouse|touch|pen]
//                    [--strokes 'name,name'] [--after '<js>'] [--tag x] [--keep]
// Strokes are given in fractions of the pattern canvas: wave, loop, line, zig, dot.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const { loadPlaywright, resolveChromeBin } = await import(path.join(repo, 'tools/lib/playwright.mjs'));
const { pick, contextOf } = await import(path.join(repo, 'tools/lib/devices.mjs'));

const argv = process.argv.slice(2);
const file = argv.shift(), out = argv.shift();
const opt = { devices: 'laptop', theme: 'dark', views: [], pointer: 'mouse', strokes: 'wave,loop', after: [], tag: '', settle: 1800, steps: [] };
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  if (a === '--devices') opt.devices = argv[++i];
  else if (a === '--theme') opt.theme = argv[++i];
  else if (a === '--view') opt.views.push(String(argv[++i]).replace(/^#/, ''));
  else if (a === '--pointer') opt.pointer = argv[++i];
  else if (a === '--strokes') opt.strokes = argv[++i];
  else if (a === '--after') opt.after.push(argv[++i]);
  else if (a === '--tag') opt.tag = argv[++i];
  else if (a === '--settle') opt.settle = Number(argv[++i]);
  else if (a === '--outline') opt.outline = true;
  else if (a === '--clip') opt.clip = argv[++i].split(',').map(Number);
  else if (a === '--only') opt.only = argv[++i];
}
const SHAPES = {
  wave: (n = 60) => Array.from({ length: n }, (_, i) => { const t = i / (n - 1); return [0.3 + 0.4 * t, 0.42 + 0.07 * Math.sin(t * 9)]; }),
  loop: (n = 70) => Array.from({ length: n }, (_, i) => { const t = (i / (n - 1)) * 2 * Math.PI; return [0.5 + 0.13 * Math.cos(t), 0.6 + 0.09 * Math.sin(t)]; }),
  line: (n = 30) => Array.from({ length: n }, (_, i) => { const t = i / (n - 1); return [0.2 + 0.6 * t, 0.3 + 0.35 * t]; }),
  zig: (n = 9) => Array.from({ length: n }, (_, i) => [0.36 + 0.035 * i, i % 2 ? 0.5 : 0.56]),
  dot: () => [[0.44, 0.5]],
  far: (n = 40) => Array.from({ length: n }, (_, i) => { const t = i / (n - 1); return [0.12 + 0.2 * t, 0.2 + 0.1 * Math.sin(6 * t)]; }),
};
const html = fs.readFileSync(file);
const server = http.createServer((req, res) => { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); res.end(html); });
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}/index.html`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const { chromium } = await loadPlaywright();
const browser = await chromium.launch({ executablePath: resolveChromeBin(), headless: true, args: ['--enable-webgl', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--hide-scrollbars'] });
fs.mkdirSync(out, { recursive: true });
if (!opt.views.length) opt.views.push('k=*532&print=draw');
let bad = 0;
try {
  for (const device of pick(opt.devices)) {
    const context = await browser.newContext(contextOf(device, { colorScheme: opt.theme }));
    const page = await context.newPage();
    const errors = [];
    if (opt.outline) await page.addInitScript(() => {
      // (debug: remember the paths the Draw canvas fills, to show their outlines afterwards)
      const fill = CanvasRenderingContext2D.prototype.fill;
      window.__fills = [];
      CanvasRenderingContext2D.prototype.fill = function (...a) {
        if (a[0] instanceof Path2D && this.canvas && this.canvas.id === 'draw') { if (window.__fills.length > 40) window.__fills.shift(); window.__fills.push(a[0]); }
        return fill.apply(this, a);
      };
      window.__outline = (mode) => {
        const cv = document.getElementById('draw'), g = cv.getContext('2d');
        const last = window.__fills.slice(-Number(mode.last || 3));
        g.save();
        if (mode.clear) { g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height); }
        g.setTransform(2, 0, 0, 2, 0, 0);
        if (mode.evenodd) { g.globalAlpha = 0.6; g.fillStyle = '#3f6'; for (const p of last) fill.call(g, p, 'evenodd'); }
        g.globalAlpha = 1; g.lineWidth = mode.width || 0.5; g.strokeStyle = mode.color || '#ff0';
        for (const p of last) g.stroke(p);
        g.restore();
        return last.length;
      };
    });
    page.on('pageerror', (e) => errors.push(String((e && e.stack) || e).slice(0, 600)));
    page.on('console', (msg) => { if (msg.type() === 'error') errors.push('console: ' + msg.text().slice(0, 300)); });
    let n = 0;
    for (const view of opt.views) {
      await page.goto('about:blank');
      await page.goto(`${base}#${view}${opt.theme === 'light' ? '&theme=light' : ''}`, { waitUntil: 'load', timeout: 60000 });
      await page.waitForFunction(() => window.orbiflow && typeof window.orbiflow.state === 'function', null, { timeout: 30000 });
      await sleep(opt.settle);
      await page.evaluate(() => { try { for (const k of Object.keys(localStorage)) if (k.startsWith('orbiflow.draw.')) localStorage.removeItem(k); } catch { /* none */ } if (window.orbiflow.draw) window.orbiflow.draw({ clear: 1 }); });
      const box = await page.evaluate(() => { const r = document.getElementById('c2').getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; });
      const client = opt.pointer === 'mouse' ? null : await context.newCDPSession(page);
      const names = opt.strokes ? opt.strokes.split(',').filter(Boolean) : [];
      for (const nm of names) {
        const [shape, tool, ink] = nm.split(':');
        if (tool || ink) await page.evaluate(([t, k]) => window.orbiflow.draw({ ...(t ? { tool: t } : null), ...(k ? { ink: k } : null) }), [tool, ink]);
        const pts = (SHAPES[shape] || SHAPES.wave)().map(([fx, fy]) => [box.x + fx * box.w, box.y + fy * box.h]);
        if (opt.pointer === 'mouse') {
          await page.mouse.move(pts[0][0], pts[0][1]);
          await page.mouse.down();
          for (const p of pts.slice(1)) { await page.mouse.move(p[0], p[1]); await sleep(6); }
          await page.mouse.up();
        } else {
          // (a finger or a pencil, as the browser's own input: touch events that the page hears as pointer events)
          const type = opt.pointer === 'pen' ? 'pen' : 'touch';
          const send = (t, p, extra = {}) => client.send('Input.dispatchTouchEvent', { type: t, touchPoints: p ? [{ x: p[0], y: p[1], id: 1, force: 0.5, radiusX: 2, radiusY: 2, ...extra }] : [] });
          if (type === 'pen') {
            const pen = (t, p, buttons) => client.send('Input.dispatchMouseEvent', { type: t, x: p[0], y: p[1], button: 'left', buttons, clickCount: 1, pointerType: 'pen', force: 0.6 });
            await pen('mousePressed', pts[0], 1);
            for (const p of pts.slice(1)) { await pen('mouseMoved', p, 1); await sleep(6); }
            await pen('mouseReleased', pts[pts.length - 1], 0);
          } else {
            await send('touchStart', pts[0]);
            for (const p of pts.slice(1)) { await send('touchMove', p); await sleep(6); }
            await send('touchEnd', null);
          }
        }
        await sleep(120);
      }
      for (const js of opt.after) { const r = await page.evaluate(js); if (r !== undefined) console.log(device.id, 'js →', JSON.stringify(r)); await sleep(500); }
      await sleep(500);
      const st = await page.evaluate(() => {
        const s = window.orbiflow.state(), d = window.orbiflow.draw ? window.orbiflow.draw() : null;
        return { sig: s.sig, print: s.print, chart: s.chart, over: Math.max(0, document.documentElement.scrollWidth - window.innerWidth), draw: d };
      });
      const name = `${opt.tag ? opt.tag + '-' : ''}${device.id}-${opt.theme}-${opt.pointer}-${n++}.png`;
      if (opt.only) await page.evaluate((sel) => { for (const el of document.querySelectorAll('.stage-disc canvas')) if (!el.matches(sel)) el.style.visibility = 'hidden'; }, opt.only);
      await page.screenshot({ path: path.join(out, name), ...(opt.clip ? { clip: { x: opt.clip[0], y: opt.clip[1], width: opt.clip[2], height: opt.clip[3] } } : null) });
      console.log(device.id, view, JSON.stringify(st), '→', name, errors.length ? '\n  ERRORS: ' + errors.join('\n  ') : '');
      if (errors.length) bad++;
      errors.length = 0;
    }
    await context.close();
  }
} finally {
  await browser.close();
  server.close();
}
process.exit(bad ? 1 : 0);

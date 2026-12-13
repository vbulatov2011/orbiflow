#!/usr/bin/env node
// drawflow.mjs — scratch: Draw driven as a person would, with the results printed (the check section is written from it).
//   node drawflow.mjs <index.html> [--only a,b]
// WORK IN PROGRESS, NOT PART OF THE PAGE'S CHECKS: the sections of tools/check.mjs for Draw are to be written from this
// file, and this folder is deleted in the commit that adds them. Build first: node tools/build.mjs --app --out <dir>/index.html
// Two of its lines fail for reasons of their own, not Draw's (seen on Sun 13 Dec 2026, on the tree rebased onto 9757236):
//   - "the marker in red": it reads the first inked pixel under the stroke, which may be where the marker crosses a copy of
//     the white stroke (it then reads [249,168,177,255], red at half strength over white). Read every place under the stroke
//     and ask that most of them are see-through red.
//   - "the page opened again at its address": it reloads before the page has written its address (the page writes it 350 ms
//     after a change, later while a hand is down). Wait for location.hash to say what state().address says, then reload.
// And three of the motion part's lines go by the machine's load or by the window's shape:
//   - on a wide window the box it searches (the middle half of the pane) reaches the disc's rim, where copies are too small
//     to carry ink: ask for ink only where the picture is no smaller than a third of its size at the stroke.
//   - on the globe trip() stays 0 under Play: go by state().moving, or by the address's view before and after.
//   - how many frames go through a shutter goes by the real clock: under load a drag is slow and its travel is under the
//     shutter's pixel and a half. In tools/check.mjs use the page read frame by frame (`stepped`, tools/lib/frames.mjs).
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const { loadPlaywright, resolveChromeBin } = await import(path.join(repo, 'tools/lib/playwright.mjs'));
const { pick, contextOf } = await import(path.join(repo, 'tools/lib/devices.mjs'));
const argv = process.argv.slice(2), file = argv.shift();
const only = argv[0] === '--only' ? argv[1].split(',') : null;
const html = fs.readFileSync(file);
const server = http.createServer((req, res) => { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); res.end(html); });
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}/index.html`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const { chromium } = await loadPlaywright();
const browser = await chromium.launch({ executablePath: resolveChromeBin(), headless: true, args: ['--enable-webgl', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--hide-scrollbars'] });
let failed = 0, count = 0;
const ok = (cond, what, more = '') => { count++; if (!cond) failed++; console.log(`${cond ? 'ok  ' : 'FAIL'} ${what}${more ? '  ' + more : ''}`); };
const waitFrames = (page, n = 2) => page.evaluate((k) => new Promise((r) => { const step = () => (--k <= 0 ? r() : requestAnimationFrame(step)); requestAnimationFrame(step); }), n);
const rest = async (page) => { await page.waitForFunction(() => { const s = window.orbiflow.state(); return !s.moving && !s.settling; }, null, { timeout: 20000 }); await waitFrames(page, 2); };
const errors = [];
async function open(device, hash, o = {}) {
  const ctx = await browser.newContext(contextOf(device, { colorScheme: o.theme || 'dark' }));
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(String((e && e.stack) || e).slice(0, 500)));
  page.on('console', (m) => { if (m.type() === 'error' && !/favicon/.test(m.text())) errors.push('console: ' + m.text().slice(0, 300)); });
  await page.goto(base + '#' + hash + (o.theme === 'light' ? '&theme=light' : ''), { waitUntil: 'load' });
  await page.waitForFunction(() => window.orbiflow && window.orbiflow.state);
  await rest(page);
  return { ctx, page };
}
const D = (page, o) => page.evaluate((o) => window.orbiflow.draw(o), o);
const boxOf = (page) => page.evaluate(() => { const r = document.getElementById('c2').getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; });
/** Of these places of the page (css px), how many have ink on the Draw canvas; and the colour at the first that has. */
const inkAt = (page, pts) => page.evaluate((pts) => {
  const cv = document.getElementById('draw'), r = cv.getBoundingClientRect(), g = cv.getContext('2d'), k = cv.width / r.width;
  let n = 0, first = null;
  for (const [x, y] of pts) {
    const d = g.getImageData(Math.round((x - r.left) * k), Math.round((y - r.top) * k), 1, 1).data;
    if (d[3] > 40) { n++; if (!first) first = [d[0], d[1], d[2], d[3]]; }
  }
  return { n, of: pts.length, first };
}, pts);
/** How much of the Draw canvas has ink (a part of all its pixels). */
const inkShare = (page) => page.evaluate(() => {
  const cv = document.getElementById('draw'), g = cv.getContext('2d'), d = g.getImageData(0, 0, cv.width, cv.height).data;
  let n = 0;
  for (let i = 3; i < d.length; i += 4) if (d[i] > 40) n++;
  return n / (cv.width * cv.height);
});
const linePts = (b, fx0, fy0, fx1, fy1, n = 24) => Array.from({ length: n }, (_, i) => { const t = i / (n - 1); return [b.x + b.w * (fx0 + (fx1 - fx0) * t), b.y + b.h * (fy0 + (fy1 - fy0) * t)]; });
async function mouseStroke(page, pts) {
  await page.mouse.move(pts[0][0], pts[0][1]); await page.mouse.down();
  for (const p of pts.slice(1)) { await page.mouse.move(p[0], p[1]); await sleep(5); }
  await page.mouse.up(); await waitFrames(page, 2);
}
const want = (name) => !only || only.includes(name);

try {
  // ------------------------------------------------------------------------------------------------ the bar, with a mouse
  if (want('bar')) {
    const [laptop] = pick('laptop');
    const { ctx, page: p } = await open(laptop, 'k=*532&print=jets');
    const row = await p.evaluate(() => { const b = document.querySelector('#print-menu .print-opt[data-print="draw"]'); return b ? { name: b.querySelector('.print-name').textContent, title: b.title || '', hidden: b.hidden } : null; });
    ok(row && row.name === 'Draw' && !row.title && !row.hidden, 'the list of prints has an entry named Draw, with no sentence on it', JSON.stringify(row));
    await p.click('#print-pick'); await p.click('#print-menu .print-opt[data-print="draw"]'); await rest(p);
    const s0 = await p.evaluate(() => { const st = window.orbiflow.state(), bar = document.getElementById('draw-bar'), fl = document.getElementById('draw-btn'), c = document.getElementById('c2'); return { print: st.print, address: st.address, bar: !bar.hidden && bar.getBoundingClientRect().width > 0, fluidPencil: !fl.hidden && getComputedStyle(fl).display !== 'none', cursor: getComputedStyle(c).cursor, d: window.orbiflow.draw() }; });
    ok(s0.print === 'draw' && /(^|&)print=draw(&|$)/.test(s0.address) && s0.bar && !s0.fluidPencil && s0.cursor === 'crosshair' && s0.d.on && s0.d.mode === 'draw' && s0.d.strokes === 0,
      'picked there: the print is Draw, the address says so, its bar is on the picture with the pencil pressed, and the Jets\' pencil is away', JSON.stringify({ ...s0, d: { on: s0.d.on, mode: s0.d.mode, strokes: s0.d.strokes, tool: s0.d.tool, ink: s0.d.ink } }));
    const b = await boxOf(p), trip0 = await p.evaluate(() => window.orbiflow.trip());
    const A = linePts(b, 0.42, 0.44, 0.58, 0.50);
    await mouseStroke(p, A);
    const s1 = await D(p), i1 = await inkAt(p, A), share1 = await inkShare(p), trip1 = await p.evaluate(() => window.orbiflow.trip());
    ok(s1.strokes === 1 && i1.n >= i1.of - 2 && Math.abs(trip1 - trip0) < 1e-9, 'a drag draws a stroke under the pointer, and the picture stays', `(${i1.n}/${i1.of} places inked; the pattern went ${(trip1 - trip0).toExponential(1)})`);
    // (one stroke of the pen, 3.4 px wide and this long, covers this part of the canvas; every copy of the piece has it)
    const len = Math.hypot(A[A.length - 1][0] - A[0][0], A[A.length - 1][1] - A[0][1]), own = (len * 3.4) / (b.w * b.h);
    ok(share1 > 8 * own && s1.copies >= 60, 'and it stands in every copy of the piece that the globe shows', `(${(share1 / own).toFixed(1)} strokes' worth of ink, ${s1.copies} copies)`);
    ok(i1.first && i1.first[0] > 200 && i1.first[1] > 200 && i1.first[2] > 200, 'in the page\'s own ink, white on the dark page', JSON.stringify(i1.first));
    // undo / redo by the keys of the bar and of the keyboard
    await p.click('#draw-undo'); await waitFrames(p, 2);
    const u1 = await D(p), su = await inkShare(p);
    await p.click('#draw-redo'); await waitFrames(p, 2);
    const u2 = await D(p), sr = await inkShare(p);
    ok(u1.strokes === 0 && su === 0 && u1.canRedo && u2.strokes === 1 && Math.abs(sr - share1) < 0.03 * share1, 'Undo takes the stroke away and Redo lays it back as it was', `(${u1.strokes} → ${u2.strokes}; ink ${su} → ${sr.toFixed(5)} of ${share1.toFixed(5)})`);
    await p.keyboard.press('Control+z'); await waitFrames(p, 2);
    const k1 = await D(p);
    await p.keyboard.press('Control+Shift+z'); await waitFrames(p, 2);
    const k2 = await D(p);
    await p.keyboard.press('Meta+z'); await waitFrames(p, 2);
    const k3 = await D(p);
    await p.keyboard.press('Control+y'); await waitFrames(p, 2);
    const k4 = await D(p);
    ok(k1.strokes === 0 && k2.strokes === 1 && k3.strokes === 0 && k4.strokes === 1, 'and so do Ctrl+Z, Shift+Ctrl+Z, ⌘Z and Ctrl+Y', `(${[k1, k2, k3, k4].map((s) => s.strokes).join(' ')})`);
    // the marker, in red
    await p.click('[data-draw-tool="marker"]'); await p.click('[data-draw-ink="red"]');
    const B = linePts(b, 0.40, 0.58, 0.60, 0.56);
    await mouseStroke(p, B);
    const s2 = await D(p), i2 = await inkAt(p, B), addr2 = await p.evaluate(() => window.orbiflow.state().address);
    ok(s2.strokes === 2 && s2.tool === 'marker' && s2.ink === 'red' && i2.n >= i2.of - 2 && i2.first && i2.first[0] > 200 && i2.first[1] < 130 && i2.first[3] > 100 && i2.first[3] < 160 && s2.widths[1] > 3 * s2.widths[0],
      'the marker in red: a wide stroke that shows through', `(${JSON.stringify(i2.first)}, widths ${s2.widths.join(' and ')} px)`);
    ok(/(^|&)tool=marker(&|$)/.test(addr2) && /(^|&)ink=red(&|$)/.test(addr2), 'and the address names the tool and the ink', addr2);
    // the eraser across the first stroke
    await p.click('[data-draw-tool="eraser"]');
    const wellOff = await p.evaluate(() => [...document.querySelectorAll('#draw-inks .dink')].every((x) => x.disabled));
    const mid = A[12], E = [[mid[0] - 2, mid[1] - 40], [mid[0], mid[1] - 20], [mid[0], mid[1]], [mid[0], mid[1] + 20], [mid[0] + 2, mid[1] + 40]];
    await mouseStroke(p, E);
    const s3 = await D(p), i3 = await inkAt(p, [mid]), i3b = await inkAt(p, [A[0], A[A.length - 1]]);
    ok(s3.strokes === 3 && i3.n === 0 && i3b.n === 2 && wellOff, 'the eraser takes the ink away where it goes, and nowhere else; it asks for no ink', `(under it ${i3.n}/1, at the stroke's two ends ${i3b.n}/2; the inks gray: ${wellOff})`);
    // clear, and back
    await p.click('#draw-clear'); await waitFrames(p, 2);
    const c1 = await D(p), sc = await inkShare(p);
    await p.click('#draw-undo'); await waitFrames(p, 2);
    const c2 = await D(p);
    ok(c1.strokes === 0 && sc === 0 && c2.strokes === 3, 'Clear empties the drawing, and Undo brings it back', `(${c1.strokes}, then ${c2.strokes})`);
    // kept between visits
    const before = await inkShare(p), addr = await p.evaluate(() => window.orbiflow.state().address);
    await p.reload({ waitUntil: 'load' });
    await p.waitForFunction(() => window.orbiflow && window.orbiflow.state); await rest(p);
    const r1 = await D(p), after = await inkShare(p);
    ok(r1.on && r1.strokes === 3 && r1.tool === 'eraser' && r1.ink === 'red' && Math.abs(after - before) < 2e-4, 'the page opened again at its address: the drawing is there, and the tool and the ink', `(${r1.strokes} strokes, ${r1.tool}, ${r1.ink}; ink ${before.toFixed(5)} → ${after.toFixed(5)})`);
    ok(!/draw=|strokes=/.test(addr) && addr.length < 200, 'the address does not carry the drawing', addr);
    // the pencil not pressed: a drag slides the picture, the tools are away
    await p.click('#draw-mode'); await waitFrames(p, 2);
    const m1 = await p.evaluate(() => ({ d: window.orbiflow.draw(), shown: [...document.querySelectorAll('#draw-bar > *')].filter((x) => getComputedStyle(x).display !== 'none' && x.getBoundingClientRect().width > 0).map((x) => x.id || x.className), cursor: getComputedStyle(document.getElementById('c2')).cursor, pressed: document.getElementById('draw-mode').getAttribute('aria-pressed') }));
    const t0 = await p.evaluate(() => window.orbiflow.trip());
    await mouseStroke(p, linePts(b, 0.40, 0.40, 0.60, 0.52, 12)); await rest(p);
    const m2 = await D(p), t1 = await p.evaluate(() => window.orbiflow.trip());
    ok(m1.d.mode === 'pan' && m1.pressed === 'false' && m1.shown.length === 1 && m1.shown[0] === 'draw-mode' && m1.cursor !== 'crosshair' && m2.strokes === 3 && t1 - t0 > 0.05,
      'the pencil let go: the tools are away, and a drag slides the picture and draws nothing', `(shown: ${m1.shown.join(', ')}; pointer ${m1.cursor}; ${m2.strokes} strokes; the pattern went ${(t1 - t0).toFixed(3)})`);
    // another print and back; another surface and back
    await p.evaluate(() => window.orbiflow.setPrint('chain')); await rest(p);
    const o1 = await p.evaluate(() => ({ bar: !document.getElementById('draw-bar').hidden, cv: !document.getElementById('draw').hidden, mode: document.getElementById('stage2').dataset.drawMode || '' }));
    await p.evaluate(() => window.orbiflow.setPrint('draw')); await rest(p);
    const o2 = await D(p);
    ok(!o1.bar && !o1.cv && !o1.mode && o2.strokes === 3 && o2.mode === 'pan', 'under another print the bar and the drawing are away; back in Draw they are as they were left', JSON.stringify({ o1, strokes: o2.strokes, mode: o2.mode }));
    await p.evaluate(() => { location.hash = 'k=*632&print=draw'; }); await p.waitForFunction(() => window.orbiflow.state().sig === '*632'); await rest(p);
    const n1 = await D(p);
    await p.evaluate(() => { location.hash = 'k=*532&print=draw'; }); await p.waitForFunction(() => window.orbiflow.state().sig === '*532'); await rest(p);
    const n2 = await D(p);
    ok(n1.strokes === 0 && n1.key !== n2.key && n2.strokes === 3, 'each surface has a drawing of its own', `(${n1.key}: ${n1.strokes}; ${n2.key}: ${n2.strokes})`);
    await ctx.close();
  }

  // ------------------------------------------------------------------------------------------------ fingers on a phone
  if (want('touch')) {
    const [phone] = pick('pixel-10');
    const { ctx, page: p } = await open(phone, 'k=*632&print=draw', { theme: 'light' });
    await p.evaluate(() => { for (const k of Object.keys(localStorage)) if (k.startsWith('orbiflow.draw.')) localStorage.removeItem(k); window.orbiflow.draw({ clear: 1 }); });
    const cdp = await ctx.newCDPSession(p), touch = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
    const b = await boxOf(p);
    const lay = await p.evaluate(() => {
      const bar = document.getElementById('draw-bar'), r = bar.getBoundingClientRect(), st = document.getElementById('stage2').getBoundingClientRect();
      const keys = [...bar.querySelectorAll('button')].filter((x) => getComputedStyle(x).display !== 'none' && x.getBoundingClientRect().width > 0 && !x.closest('#draw-inks')).map((x) => { const q = x.getBoundingClientRect(); return { id: x.id || x.dataset.drawTool, w: q.width, h: q.height, l: q.left, r: q.right }; });
      return { over: Math.max(0, document.documentElement.scrollWidth - window.innerWidth), bar: [r.left, r.right, r.top, r.bottom].map(Math.round), stage: [st.left, st.right, st.top, st.bottom].map(Math.round), keys, well: !!document.getElementById('draw-ink').offsetParent, row: getComputedStyle(document.getElementById('draw-inks')).display };
    });
    const fits = lay.over === 0 && lay.keys.every((k) => k.w >= 36 && k.h >= 36 && k.l >= lay.stage[0] - 0.5 && k.r <= lay.stage[1] + 0.5);
    ok(fits && lay.well, 'on the phone the bar fits the picture\'s width, every key a finger\'s size, the inks behind one well', JSON.stringify(lay));
    // one finger draws
    const A = linePts(b, 0.30, 0.40, 0.62, 0.46, 16);
    await touch('touchStart', [{ x: A[0][0], y: A[0][1], id: 1 }]);
    for (const q of A.slice(1)) { await touch('touchMove', [{ x: q[0], y: q[1], id: 1 }]); await sleep(12); }
    await touch('touchEnd', []); await waitFrames(p, 3);
    const s1 = await D(p), i1 = await inkAt(p, A);
    ok(s1.strokes === 1 && i1.n >= i1.of - 2 && i1.first && i1.first[0] < 60, 'one finger draws, in the page\'s ink: black on the light page', `(${i1.n}/${i1.of}; ${JSON.stringify(i1.first)})`);
    // two fingers that land together slide the picture and leave no mark
    const t0 = await p.evaluate(() => window.orbiflow.trip());
    const two = (dx) => [{ x: b.x + b.w * 0.4 + dx, y: b.y + b.h * 0.6, id: 1 }, { x: b.x + b.w * 0.6 + dx, y: b.y + b.h * 0.62, id: 2 }];
    await touch('touchStart', [two(0)[0]]); await sleep(30);
    await touch('touchMove', [{ ...two(0)[0], x: two(0)[0].x + 3 }]); await sleep(20);
    await touch('touchStart', two(0)); await waitFrames(p, 2);
    for (let i = 1; i <= 10; i++) { await touch('touchMove', two(7 * i)); await waitFrames(p, 1); }
    await touch('touchEnd', [two(70)[0]]); await touch('touchEnd', []); await rest(p);
    const s2 = await D(p), t1 = await p.evaluate(() => window.orbiflow.trip());
    ok(s2.strokes === 1 && t1 - t0 > 0.05 && !s2.stroking, 'two fingers slide the picture, and the first of them leaves no mark', `(${s2.strokes} stroke; the pattern went ${(t1 - t0).toFixed(3)})`);
    // a long stroke stays when a second finger lands
    const C = linePts(b, 0.25, 0.25, 0.7, 0.3, 20);
    await touch('touchStart', [{ x: C[0][0], y: C[0][1], id: 1 }]);
    for (const q of C.slice(1)) { await touch('touchMove', [{ x: q[0], y: q[1], id: 1 }]); await sleep(18); }
    const lastC = C[C.length - 1];
    await touch('touchStart', [{ x: lastC[0], y: lastC[1], id: 1 }, { x: b.x + b.w * 0.5, y: b.y + b.h * 0.8, id: 2 }]); await waitFrames(p, 2);
    await touch('touchEnd', []); await rest(p);
    const s3 = await D(p);
    ok(s3.strokes === 2, 'a stroke that was well under way stays when a second finger lands', `(${s3.strokes} strokes)`);
    // the well opens the inks; a pick shuts it
    await p.tap('#draw-ink'); await waitFrames(p, 2);
    const w1 = await p.evaluate(() => { const el = document.getElementById('draw-inks'), r = el.getBoundingClientRect(); return { open: window.orbiflow.draw().inksOpen, shown: getComputedStyle(el).display !== 'none' && r.width > 0, in: r.left >= 0 && r.right <= window.innerWidth, n: el.querySelectorAll('.dink').length, each: Math.round(el.querySelector('.dink').getBoundingClientRect().width), pitch: Math.round(el.querySelectorAll('.dink')[1].getBoundingClientRect().left - el.querySelector('.dink').getBoundingClientRect().left) }; });
    await p.tap('[data-draw-ink="blue"]'); await waitFrames(p, 2);
    const w2 = await D(p);
    ok(w1.open && w1.shown && w1.in && w1.n === 7 && w1.each >= 28 && w1.pitch >= 36 && !w2.inksOpen && w2.ink === 'blue', 'the well opens the row of inks; a pick sets the ink and shuts it', JSON.stringify({ w1, ink: w2.ink, open: w2.inksOpen }));
    await ctx.close();
  }

  // ------------------------------------------------------------------------------------------------ a pencil on an iPad
  if (want('pen')) {
    const [ipad] = pick('ipad-chrome');
    const { ctx, page: p } = await open(ipad, 'k=*732&print=draw');
    await p.evaluate(() => { for (const k of Object.keys(localStorage)) if (k.startsWith('orbiflow.draw.')) localStorage.removeItem(k); window.orbiflow.draw({ clear: 1, tool: 'pen', ink: 'ink' }); });
    const cdp = await ctx.newCDPSession(p), touch = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
    const pen = (type, q, buttons, force) => cdp.send('Input.dispatchMouseEvent', { type, x: q[0], y: q[1], button: buttons || type === 'mouseReleased' ? 'left' : 'none', buttons, clickCount: type === 'mouseMoved' ? 0 : 1, pointerType: 'pen', force });
    const b = await boxOf(p);
    const A = linePts(b, 0.40, 0.45, 0.60, 0.5, 20);
    await pen('mousePressed', A[0], 1, 0.15);
    for (let i = 1; i < A.length; i++) { await pen('mouseMoved', A[i], 1, 0.15 + (0.8 * i) / A.length); await sleep(8); }
    await pen('mouseReleased', A[A.length - 1], 0, 0); await waitFrames(p, 3);
    const s1 = await D(p), i1 = await inkAt(p, A);
    const wid = await p.evaluate(() => { const d = window.orbiflow.draw(); return d; });
    ok(s1.strokes === 1 && i1.n >= i1.of - 2, 'the pencil draws', `(${i1.n}/${i1.of})`);
    // (its pressure: the stroke is wider where it was pressed harder. Read from the canvas: ink across the stroke near its two ends.)
    const across = (q) => p.evaluate(([x, y]) => { const cv = document.getElementById('draw'), r = cv.getBoundingClientRect(), g = cv.getContext('2d'), k = cv.width / r.width; let n = 0; for (let dy = -12; dy <= 12; dy += 0.5) { const d = g.getImageData(Math.round((x - r.left) * k), Math.round((y + dy - r.top) * k), 1, 1).data; if (d[3] > 120) n++; } return n / 2; }, q);
    const wa = await across(A[3]), wb = await across(A[A.length - 3]);
    ok(wb > 1.3 * wa, 'and a harder press is a wider line', `(${wa} px near its start, ${wb} px near its end)`);
    // the hand that holds the pencil: a finger is drawing when the pencil comes down
    await sleep(500);
    const F = linePts(b, 0.30, 0.70, 0.45, 0.72, 8);
    await touch('touchStart', [{ x: F[0][0], y: F[0][1], id: 5 }]);
    for (const q of F.slice(1)) { await touch('touchMove', [{ x: q[0], y: q[1], id: 5 }]); await sleep(40); }
    const live = await D(p);
    const P2 = linePts(b, 0.55, 0.62, 0.68, 0.66, 10);
    await pen('mousePressed', P2[0], 1, 0.5);
    for (const q of P2.slice(1)) { await pen('mouseMoved', q, 1, 0.5); await sleep(8); }
    // (while the pencil draws, another finger lands and moves: it draws nothing)
    await touch('touchEnd', []);
    const G = linePts(b, 0.30, 0.30, 0.42, 0.33, 8);
    await touch('touchStart', [{ x: G[0][0], y: G[0][1], id: 6 }]);
    for (const q of G.slice(1)) { await touch('touchMove', [{ x: q[0], y: q[1], id: 6 }]); await sleep(10); }
    await touch('touchEnd', []);
    await pen('mouseReleased', P2[P2.length - 1], 0, 0); await waitFrames(p, 3);
    // (and just after it lifts, the hand comes off the glass)
    const H = linePts(b, 0.60, 0.30, 0.70, 0.34, 6);
    await touch('touchStart', [{ x: H[0][0], y: H[0][1], id: 7 }]);
    for (const q of H.slice(1)) { await touch('touchMove', [{ x: q[0], y: q[1], id: 7 }]); await sleep(8); }
    await touch('touchEnd', []); await waitFrames(p, 3);
    const s2 = await D(p), iP = await inkAt(p, P2);
    ok(live.stroking && s2.strokes === 2 && iP.n >= iP.of - 2, 'a pencil that comes down while a finger draws takes over: its stroke is the one kept', `(a finger was drawing: ${live.stroking}; ${s2.strokes} strokes; the pencil's ${iP.n}/${iP.of})`);
    ok(s2.strokes === 2 && !s2.stroking && s2.hands === 0, 'the finger\'s mark is taken back, and a finger draws nothing while the pencil draws or just after it lifts', `(${s2.strokes} strokes: the pencil's two)`);
    // (later, a finger draws again)
    await sleep(500);
    const J = linePts(b, 0.30, 0.82, 0.45, 0.84, 10);
    await touch('touchStart', [{ x: J[0][0], y: J[0][1], id: 8 }]);
    for (const q of J.slice(1)) { await touch('touchMove', [{ x: q[0], y: q[1], id: 8 }]); await sleep(30); }
    await touch('touchEnd', []); await waitFrames(p, 3);
    const s3 = await D(p);
    ok(s3.strokes === 3, 'and half a second later a finger draws again', `(${s3.strokes} strokes)`);
    await ctx.close();
  }
  // ------------------------------------------------------------------------------------------------ the picture moves
  if (want('motion')) {
    const [laptop] = pick('laptop');
    /**
     * What a place of the picture is to the surface: how far it is from the nearest copy of each of the surface's
     * special points, by the pane's own account of the pointer's place and of its marks (nothing of Draw's). Two
     * places with the same numbers are the same place of the surface.
     */
    const SETUP = () => {
      window.__sig = (x, y) => {
        const o = window.orbiflow, at = o.disc.toPoint(x, y), sc = o.scene(), kind = o.state().kind;
        if (!at || !at.p) return null;
        const p = at.p, out = {};
        for (const c of sc.cones) {
          const q = c.p;
          let d;
          if (kind === 'H') { const m = -(p[0] * q[0] + p[1] * q[1] - p[2] * q[2]); d = Math.acosh(Math.max(1, m)); }
          else if (kind === 'S') d = Math.acos(Math.max(-1, Math.min(1, p[0] * q[0] + p[1] * q[1] + p[2] * q[2])));
          else d = Math.hypot(p[0] - q[0], p[1] - q[1]);
          if (!(out[c.f] <= d)) out[c.f] = d;
        }
        return out;
      };
      /** The places of the picture (css px of the canvas, a grid of one px inside the box) that are the surface's place `want`, gathered into spots. */
      window.__same = (want, box, eps) => {
        const hits = [];
        for (let y = box[1]; y <= box[3]; y++) for (let x = box[0]; x <= box[2]; x++) {
          const g = window.__sig(x, y);
          if (!g) continue;
          let ok = true;
          for (const f of Object.keys(want)) if (!(Math.abs(g[f] - want[f]) < eps)) { ok = false; break; }
          if (ok) hits.push([x, y]);
        }
        const spots = [];
        for (const h of hits) { const s = spots.find((q) => Math.hypot(q.x / q.n - h[0], q.y / q.n - h[1]) < 6); if (s) { s.x += h[0]; s.y += h[1]; s.n++; } else spots.push({ x: h[0], y: h[1], n: 1 }); }
        return spots.map((q) => [q.x / q.n, q.y / q.n]);
      };
      window.__inkAt = (x, y) => { const cv = document.getElementById('draw'), r = cv.getBoundingClientRect(), k = cv.width / r.width, g = cv.getContext('2d'); let best = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) best = Math.max(best, g.getImageData(Math.round((x + dx) * k), Math.round((y + dy) * k), 1, 1).data[3]); return best; };
    };
    for (const [hash, label] of [['k=*732&print=draw&marks=1', 'the hyperbolic disc'], ['k=*632&print=draw&marks=1', 'the flat plane'], ['k=*532&print=draw&marks=1', 'the globe']]) {
      const { ctx, page: p } = await open(laptop, hash);
      await p.evaluate(() => { for (const k of Object.keys(localStorage)) if (k.startsWith('orbiflow.draw.')) localStorage.removeItem(k); window.orbiflow.draw({ clear: 1, tool: 'pen', ink: 'ink', mode: 'draw' }); });
      await p.evaluate(SETUP);
      const b = await boxOf(p);
      // (a short stroke from a place a little off the middle; where it began, as a place of the surface)
      const A = linePts(b, 0.47, 0.46, 0.56, 0.49, 14), Q0 = [A[0][0] - b.x, A[0][1] - b.y];
      await mouseStroke(p, A);
      const want0 = await p.evaluate(([x, y]) => window.__sig(x, y), Q0);
      const box = [Math.round(b.w * 0.25), Math.round(b.h * 0.25), Math.round(b.w * 0.75), Math.round(b.h * 0.75)];
      const scale = await p.evaluate(([x, y]) => { const o = window.orbiflow, s = window.__sig(x, y), t = window.__sig(x + 4, y); let m = 0; for (const f of Object.keys(s)) m = Math.max(m, Math.abs(s[f] - t[f])); return m / 4; }, Q0);
      const eps = 1.2 * scale;
      const before = await p.evaluate(([w, box, eps]) => window.__same(w, box, eps).map(([x, y]) => [x, y, window.__inkAt(x, y)]), [want0, box, eps]);
      const b0 = before.filter((q) => q[2] > 60).length;
      // the pencil let go, and the picture slid by hand
      await p.evaluate(() => window.orbiflow.draw({ mode: 'pan' }));
      const seen = { baked: 0, pane: 0, own: 0, frames: 0, why: new Set() };
      await p.mouse.move(b.x + b.w * 0.35, b.y + b.h * 0.6); await p.mouse.down();
      for (let i = 1; i <= 14; i++) {
        await p.mouse.move(b.x + b.w * 0.35 + 9 * i, b.y + b.h * 0.6 - 5 * i);
        const d = await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => r(window.orbiflow.draw()))));
        seen.frames++; if (d.baked) seen.baked++; if (d.shutter === 'pane') seen.pane++; if (d.shutter === 'own') seen.own++; if (d.why) seen.why.add(d.why);
      }
      await p.mouse.up(); await rest(p); await sleep(300); await waitFrames(p, 3);
      const after = await p.evaluate(([w, box, eps]) => window.__same(w, box, eps).map(([x, y]) => [x, y, window.__inkAt(x, y)]), [want0, box, eps]);
      const a1 = after.filter((q) => q[2] > 60).length, d1 = await D(p);
      ok(before.length >= 2 && b0 === before.length, `${label} – before the slide: the stroke begins at the same place of the surface in every copy`, `(${b0} of ${before.length} such places inked)`);
      ok(after.length >= 2 && a1 === after.length && !d1.baked && d1.strokes === 1, `${label} – after a slide by hand the drawing stands where the surface went, sharp again`, `(${a1} of ${after.length} such places inked; baked ${d1.baked})`);
      ok(seen.baked > 0 && (seen.pane > 0 || seen.own > 0), `${label} – while it slid the drawing went through the picture's shutter`, `(${seen.baked} of ${seen.frames} frames; the pane's ${seen.pane}, its own ${seen.own}; ${[...seen.why].join('; ')})`);
      // Play
      const tp0 = await p.evaluate(() => window.orbiflow.trip());
      await p.evaluate(() => window.orbiflow.goOn(true));
      const play = { baked: 0, frames: 0, moving: 0, why: new Set() };
      for (let i = 0; i < 30; i++) { const d = await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => r({ d: window.orbiflow.draw(), s: window.orbiflow.state() })))); play.frames++; if (d.d.baked) play.baked++; if (d.s.moving) play.moving++; if (d.d.why) play.why.add(d.d.why); }
      const tp1 = await p.evaluate(() => window.orbiflow.trip());
      await p.evaluate(() => window.orbiflow.goOn(false)); await rest(p); await sleep(300); await waitFrames(p, 3);
      const after2 = await p.evaluate(([w, box, eps]) => window.__same(w, box, eps).map(([x, y]) => [x, y, window.__inkAt(x, y)]), [want0, box, eps]);
      const a2 = after2.filter((q) => q[2] > 60).length, d2 = await D(p);
      ok(tp1 - tp0 > 0.02 && after2.length >= 2 && a2 === after2.length && !d2.baked, `${label} – Play carries the drawing with the surface, and it is sharp when Play stops`, `(the pattern went ${(tp1 - tp0).toFixed(3)} in ${play.frames} frames, moving in ${play.moving}, through the shutter in ${play.baked}; ${[...play.why].join('; ')}; ${a2} of ${after2.length} places inked)`);
      await ctx.close();
    }
  }
  // ------------------------------------------------------------------------------------------------ every chart of every kind of surface
  if (want('sweep')) {
    const { makeModel } = await import(path.join(repo, 'src/model.js'));
    const { sphereSubtype, sphereChartsFor } = await import(path.join(repo, 'src/sphere-chart.js'));
    const { euclidSubtype, euclidChartsFor } = await import(path.join(repo, 'src/euclid-chart.js'));
    const CHART = await import(path.join(repo, 'src/chart.js'));
    const charts = (m) => (m.kind === 'S' ? sphereChartsFor(sphereSubtype(m)) : m.kind === 'E' ? euclidChartsFor(euclidSubtype(m)) : CHART.CHARTS);
    const SIGS = (process.env.SIGS || '532,*532,22,2*3,*632,2222,o,xx,4*2,ii,*22i,2*i,5.,*4.,*7.,.14.,*732,237,23i,ff,o2').split(',');
    for (const dev of pick(process.env.DEVS || 'laptop')) {
      const { ctx, page: p } = await open(dev, 'k=*532&print=draw');
      const cdp = dev.touch ? await ctx.newCDPSession(p) : null;
      const bad = [], slow = [];
      let views = 0;
      for (const sig of SIGS) {
        for (const chart of charts(makeModel(sig))) {
          await p.evaluate((h) => { location.hash = h; }, `k=${sig}&print=draw&chart=${chart}&marks=1`);
          try { await p.waitForFunction(([c, sg]) => { const s = window.orbiflow.state(); return s.chart === c && s.print === 'draw'; }, [chart, sig], { timeout: 8000 }); } catch { bad.push(`${sig}/${chart}: the page did not open it (${JSON.stringify(await p.evaluate(() => { const s = window.orbiflow.state(); return [s.sig, s.chart, s.print]; }))})`); continue; }
          await rest(p);
          await p.evaluate(() => { for (const k of Object.keys(localStorage)) if (k.startsWith('orbiflow.draw.')) localStorage.removeItem(k); window.orbiflow.draw({ clear: 1, tool: 'pen', ink: 'ink', mode: 'draw' }); });
          const b = await boxOf(p);
          // (a way across a part of the picture that the chart has points for)
          const line = await p.evaluate((b) => {
            const d = window.orbiflow.disc;
            for (const [x0, y0, x1, y1] of [[0.47, 0.46, 0.57, 0.5], [0.62, 0.3, 0.72, 0.34], [0.2, 0.52, 0.3, 0.55], [0.5, 0.2, 0.6, 0.23], [0.3, 0.75, 0.4, 0.78]]) {
              let ok = true;
              for (let i = 0; i <= 10 && ok; i++) { const t = i / 10, at = d.toPoint(b.w * (x0 + (x1 - x0) * t), b.h * (y0 + (y1 - y0) * t)); if (!at || !at.p) ok = false; }
              if (ok) return [x0, y0, x1, y1];
            }
            return null;
          }, b);
          if (!line) { bad.push(`${sig}/${chart}: no place to draw`); continue; }
          const A = linePts(b, ...line, 14);
          if (cdp) {
            const touch = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
            await touch('touchStart', [{ x: A[0][0], y: A[0][1], id: 1 }]);
            for (const q of A.slice(1)) { await touch('touchMove', [{ x: q[0], y: q[1], id: 1 }]); await sleep(8); }
            await touch('touchEnd', []); await waitFrames(p, 2);
          } else await mouseStroke(p, A);
          await waitFrames(p, 2);
          const d = await D(p), i = await inkAt(p, A), share = await inkShare(p);
          const len = Math.hypot(A[13][0] - A[0][0], A[13][1] - A[0][1]), own = (len * 3.4) / (b.w * b.h);
          views++;
          const line1 = `${sig}/${chart}: ${d.strokes} stroke, ${i.n}/${i.of} under the pointer, ${(share / own).toFixed(1)} strokes' worth in ${d.copies} copies, ${d.laid} points, ${d.ms.toFixed(1)} ms${d.problem ? ', ' + d.problem : ''}`;
          if (!(d.strokes === 1 && !d.problem && i.n >= i.of - 2 && share > 0.8 * own)) bad.push(line1);
          if (process.env.VERBOSE) console.log('   ', dev.id, line1);
          if (d.ms > 12) slow.push(`${sig}/${chart} ${d.ms.toFixed(0)} ms`);
        }
      }
      ok(!bad.length, `${dev.id} – in every chart of ${SIGS.length} surfaces a stroke is drawn under the pointer (${views} views)`, bad.join('\n      '));
      if (slow.length) console.log('    slow (wall clock): ' + slow.join(', '));
      await ctx.close();
    }
  }
} finally {
  await browser.close();
  server.close();
}
if (errors.length) { failed++; console.log('PAGE ERRORS:\n  ' + errors.join('\n  ')); }
console.log(`${count - failed}/${count} passed`);
process.exit(failed ? 1 : 0);

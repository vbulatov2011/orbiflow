#!/usr/bin/env node
// draw-sweep.mjs [page file] [--only=sig,sig] [--catalogue] [--device=id] [--hand=mouse|touch|pen] [--shots=dir] [--quick]
//
// The Draw print over the surfaces and over every chart the page lists for each, under a hand. By hand, before a
// change to Draw ships (headless Chrome on a real GPU); not part of the checks, which have their own section.
//
// His words that this stands for (Sat 12 Dec 2026, 19:51): "It should be like a drawing app ... and just draw on the
// [Orbiflow] directly. It should support both, iPad, the, phone, and the MacBook ... the drawing should just work."
// And 21:20: "deploy some common animating elements, like spinning wheels, or also maybe cannons which shoot balls
// ... there is an extra button called "Solve," which does the Newton steps and solves for the orbit." And
// DESIGN_PRINCIPLES.md, 1: the cases come from the page's own lists (the charts are read from the page's View list).
//
// For each surface, in each chart the page lists for it:
//   at rest      the print is on, every copy the picture has room for is drawn, and nothing is logged
//   a stroke     a line drawn by the hand across the middle is one thing more, and there is ink on the canvas
//   the palm     (--hand=pen: a pencil as the browser itself makes one, with the hand that holds it) a touch that
//                comes down while the pencil draws, drags and lifts, and comes down again as the pencil lifts,
//                makes no line, cuts the pencil's line no shorter and leaves the picture where it was: "palm"
//                with the line's points beside those of the pencil alone
//   a wheel, a cannon   each stood by a press and a drag
//   Solve        the cannon's ball comes in at a copy of the cannon: the gap is closed, in how many steps; on a
//                pattern round one centre, where no way closes, no Solve is offered and nothing is called open
//   the chip     a moving frame of this drawing (a line, a wheel, and the cannon, which is the chosen thing: its
//                ring is dashed) as the graphics chip lays it is the frame the canvas lays: "chip" with the mean
//                difference of 255 and the largest of a block of 8 by 8 pixels. The mean is the smoothing of the
//                edges, and the same drawing in fewer pixels has more edge to the pixel: its limit is 2.5 where
//                the picture's shorter side is the iPad's (1788 px), and in proportion for a smaller picture, up
//                to twice that (his phones' pictures are 842 and 852 px across)
//   a time       with a time offset in "Time + Color" the print loops; Solve leaves no seam and no open cannon
//   Play         the page carries the picture along a generator: the drawing goes through a shutter where the chart
//                has one, and the page's meters count no ghost and no pop; "by chip" or "by canvas", how many of
//                the frames each laid. In the charts whose moving picture the pane itself makes on a canvas (a
//                wallpaper in the projective plane and in Riemann's view, a frieze's ring, a rosette's log-polar
//                strip) the canvas lays them, and elsewhere none is the canvas's
//   an address   (the first chart) an address opened in the tab that is open: the drawing is there, and the view it
//                set, with nothing moving, is no travel to the meter: the next chart's Play counts no ghost for it
//   reload       (the first chart) the page loaded again: the drawing is there again
// A line for each chart, and at the end how many failed. --quick leaves out Play and the time.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { DEVICES, contextOf } from './lib/devices.mjs';
import { loadPlaywright, resolveChromeBin, REPO_ROOT } from './lib/playwright.mjs';

if (process.env.NODE_TEST_CONTEXT) process.exit(0);
const args = process.argv.slice(2), flags = args.filter((a) => a.startsWith('--')), rest = args.filter((a) => !a.startsWith('--'));
const flag = (name) => { const f = flags.find((a) => a === '--' + name || a.startsWith('--' + name + '=')); return f ? (f.includes('=') ? f.slice(f.indexOf('=') + 1) : true) : null; };
const file = rest[0] || path.join(REPO_ROOT, 'docs', 'index.html');
const device = DEVICES.find((d) => d.id === (flag('device') || 'laptop'));
if (!device) { console.error(`no such device; one of: ${DEVICES.map((d) => d.id).join(' ')}`); process.exit(2); }
const HAND = flag('hand') || (device.touch ? 'touch' : 'mouse');
const shots = flag('shots') && flag('shots') !== true ? String(flag('shots')) : '';
const quick = !!flag('quick');

// One or two surfaces of each kind the page has, and the ones a print has broken on before (LESSONS.md, 5: a surface
// of handles; a frieze; a rosette of few and of many turns; a surface with a mirror; one with a cusp). And three that
// open with the scissors on (a cut that was made: page-address.js, decByDefault), flat and not: until Sun 13 Dec 2026
// Draw's bar was hidden there and its hand off, and the line of each such surface says "scissors".
let SIGS = ['3333', '*237', 'ooo', '23i', '532', '*532', '2*2', '22', '442', '*442', '2222', 'o', 'xx', '*2222', '*22222', '**', 'ii', '*22i', '4.', '*5.', '.14.'];
if (flag('catalogue')) {
  const data = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'data', 'famous-orbifolds.json'), 'utf8'));
  SIGS = [...data.entries.filter((e) => e.kind !== 'bad').map((e) => e.ascii), '4.', '*5.', '.14.', '1.'];
}
if (flag('only') && flag('only') !== true) SIGS = String(flag('only')).split(',');

const buf = fs.readFileSync(file);
const server = http.createServer((req, res) => { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(buf); });
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}/`;
const { chromium } = await loadPlaywright();
const browser = await chromium.launch({ headless: true, executablePath: resolveChromeBin(), args: ['--use-gl=angle', '--use-angle=metal', '--enable-webgl', '--ignore-gpu-blocklist'] });
if (shots) fs.mkdirSync(shots, { recursive: true });

let failed = 0, ran = 0;
const fails = [];
// (the charts whose moving picture the pane paints on its own canvas, whatever the print: disc.js, drawEuclidProjected)
const PANE_CANVAS = new Set(['proj', 'riemann', 'ring', 'logpolar']);
try {
  for (const sig of SIGS) {
    const ctx = await browser.newContext(contextOf(device));
    const page = await ctx.newPage();
    const logs = [];
    page.on('console', (m) => { if (m.type() === 'error') logs.push(m.text().slice(0, 240)); });
    page.on('pageerror', (e) => logs.push(`thrown: ${String(e.stack || e.message || e).slice(0, 400)}`));
    const cdp = await ctx.newCDPSession(page);
    const frames = (n = 2) => page.evaluate((k) => new Promise((r) => { let i = 0; const f = () => (++i >= k ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); }), n);
    const open = async (hash) => {
      await page.goto(`${base}#${hash}`, { waitUntil: 'load' });
      await page.waitForFunction(() => window.orbiflow && window.orbiflow.state && window.orbiflow.state().sig !== undefined, null, { timeout: 60000 });
      await page.waitForTimeout(700);
    };
    const drag = async (pts, palm = null) => {
      if (HAND === 'pen') {
        // (a pencil as the browser makes one: a mouse event of pointerType 'pen', two places to a frame, as a pencil
        // reports them. With `palm`, a touch comes down a third of the way along, drags and lifts, and comes down
        // again as the pencil lifts: the hand that holds it)
        const pen = (type, [x, y], buttons) => cdp.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons, clickCount: type === 'mouseMoved' ? 0 : 1, pointerType: 'pen', force: 0.5 });
        const touch = async (list) => {
          await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: list[0][0], y: list[0][1], id: 7 }] });
          for (const [x, y] of list.slice(1)) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y, id: 7 }] });
          await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        };
        const third = Math.floor(pts.length / 3);
        await pen('mousePressed', pts[0], 1); await frames(2);
        for (let i = 1; i < pts.length; i++) {
          await pen('mouseMoved', pts[i], 1);
          if (i % 2 === 0) await frames(1);
          if (palm && i === third) { await touch(palm); await frames(1); }
        }
        await pen('mouseReleased', pts[pts.length - 1], 0);
        if (palm) await touch(palm);
        await frames(3);
        return;
      }
      if (HAND === 'touch') {
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: pts[0][0], y: pts[0][1], id: 1 }] }); await frames(2);
        for (const [x, y] of pts.slice(1)) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y, id: 1 }] }); await frames(1); }
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await frames(3);
      } else {
        await page.mouse.move(pts[0][0], pts[0][1]); await page.mouse.down(); await frames(2);
        for (const [x, y] of pts.slice(1)) { await page.mouse.move(x, y); await frames(1); }
        await page.mouse.up(); await frames(3);
      }
    };
    const line = (a, b, n = 18, wob = 0) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t + wob * Math.sin(7 * t)]; });
    const st = () => page.evaluate(() => {
      const o = window.orbiflow, d = o.draw(), u = d.ui || {}, cv = document.getElementById('drawing');
      // (ink on the print's own canvas, where it is the one that shows: every 16th pixel of the middle half)
      let ink = -1;
      try {
        if (cv && !cv.hidden && cv.width) {
          const g = cv.getContext('2d'), w = cv.width, h = cv.height, x0 = Math.floor(w / 4), y0 = Math.floor(h / 4), px = g.getImageData(x0, y0, Math.floor(w / 2), Math.floor(h / 2)).data;
          ink = 0;
          for (let i = 3; i < px.length; i += 64) if (px[i] > 24) ink++;
        }
      } catch { ink = -2; }
      return { on: !!d.on, copies: d.copies || 0, drawn: d.drawn || 0, ms: d.ms || 0, problem: d.problem || '', why: d.why || '', loop: !!d.loop, N: d.N || 1, shutter: d.shutter || '', items: u.items || 0, strokes: u.strokes || 0, wheels: u.wheels || 0, cannons: u.cannons || 0, gap: u.gap || 0, open: u.open || 0, closed: u.closed || 0, seams: u.seams || 0, never: u.never || 0, chip: u.chip || '', solve: !!u.solveShown, ink, hidden: !!(cv && cv.hidden) };
    });
    const act = (what, arg) => page.evaluate(([w, a]) => window.orbiflow.drawDo(w, a), [what, arg]);

    await open(`k=${encodeURIComponent(sig)}&print=draw&marks=0`);
    // (the charts: the page's own View list, which it writes when the list is opened)
    const head = await page.evaluate(async () => {
      const o = window.orbiflow, s = o.state(), key = document.getElementById('views-key');
      let charts = o.views().rows.map((r) => r.id);
      if (!charts.length && key) { key.click(); await new Promise((r) => setTimeout(r, 120)); charts = o.views().rows.map((r) => r.id); key.click(); await new Promise((r) => setTimeout(r, 120)); }
      return { sig: s.sig, kind: s.kind, print: s.print, charts, chart: s.chart, dec: !!s.dec };
    });
    if (head.print !== 'draw') {
      // (a surface the print does not stand on: the page says which print it gave instead, and that is the answer)
      console.log(`${sig.padEnd(8)} ${'—'.padEnd(9)} not listed here (the page shows ${head.print})`);
      await ctx.close();
      continue;
    }
    let first = true;
    for (const chart of head.charts.length ? head.charts : [head.chart]) {
      ran++;
      const bad = [];
      const want = (ok, what) => { if (!ok) bad.push(what); };
      logs.length = 0;
      await page.evaluate((c) => window.orbiflow.setChart(c), chart); await frames(12); await page.waitForTimeout(350);
      const box = await page.evaluate(() => { const r = document.getElementById('c2').getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; });
      const cx = box.x + box.w / 2, cy = box.y + box.h / 2, u = Math.min(box.w, box.h) / 10;
      let s = await st();
      want(s.on, 'the print is not on'); want(s.copies > 0, 'no copy is drawn'); want(!s.problem, `it says: ${s.problem}`);
      const rest0 = { copies: s.copies, ms: s.ms };
      await act('clear'); await frames(3);
      await act('tool', 'pen'); await act('ink', 'c1');
      const stroke1 = line([cx - 1.4 * u, cy + 0.5 * u], [cx + 1.1 * u, cy + 1.1 * u], 22, 0.3 * u);
      let palmSay = '';
      if (HAND === 'pen') {
        // The hand that holds the pencil. First the pencil's line alone, to know how long it is, and taken back;
        // then the same line with the hand on the glass.
        const lines = () => page.evaluate(() => ({ n: window.orbiflow.drawDo('items').filter((x) => x.type === 'stroke').map((x) => x.raw.length / 3), view: JSON.stringify(window.orbiflow.state().view) }));
        await drag(stroke1);
        const alone = await lines();
        await act('undo'); await frames(2); await page.waitForTimeout(400);
        await drag(stroke1, line([cx + 0.6 * u, cy + 2.2 * u], [cx + 1.8 * u, cy + 2.9 * u], 6));
        const held = await lines();
        want(alone.n.length === 1 && held.n.length === 1 && held.n[0] >= 0.8 * alone.n[0], `the hand that holds the pencil: ${held.n.length} lines of ${held.n.join(', ') || 'no'} points, where the pencil alone drew ${alone.n.length} of ${alone.n.join(', ') || 'no'}`);
        want(held.view === alone.view, 'the hand that holds the pencil moved the picture');
        palmSay = `  palm ${held.n.join(',')}/${alone.n.join(',')}`;
        await page.waitForTimeout(400);
      } else await drag(stroke1);
      s = await st();
      want(s.strokes === 1, `a stroke: ${s.strokes} lines kept`); want(s.ink > 0 || s.hidden, `a stroke: no ink on the canvas (${s.ink})`);
      await act('tool', 'wheel'); await act('ink', 'c0');
      await drag(line([cx - 1.3 * u, cy - 1.2 * u], [cx - 0.8 * u, cy - 1.2 * u], 8));
      await act('tool', 'cannon'); await act('ink', 'c2');
      await drag(line([cx + 0.7 * u, cy - 1.3 * u], [cx + 1.2 * u, cy - 0.9 * u], 8));
      s = await st();
      want(s.wheels === 1, `a wheel: ${s.wheels}`); want(s.cannons === 1, `a cannon: ${s.cannons}`);
      const gap0 = s.gap, never = s.never;
      // (Solve stands in the bar for as long as something is open, and no longer)
      want(s.solve === (s.open + s.seams > 0), `the Solve key is ${s.solve ? 'shown' : 'hidden'} with ${s.open} open and ${s.seams} seams (${s.chip})`);
      want(never ? s.open === 0 : s.open === 1, never ? `no way closes here, and ${s.open} cannon is called open` : `a cannon as it was stood: ${s.open} open`);
      const solved = await act('solve', { show: false }); await frames(3);
      s = await st();
      const freeSolve = never ? 'no way closes here' : solved ? `${solved.closed}/${solved.closed + solved.failed} in ${solved.steps}` : 'none';
      want(solved && solved.failed === 0 && s.open === 0 && (never || solved.closed === 1), `Solve: ${solved ? `${solved.closed} closed, ${solved.failed} not, gap ${s.gap.toExponential(1)}` : 'nothing to stand on'}`);
      want(!s.solve, `after Solve its key still stands (${s.chip})`);
      // The moving frame as the chip lays it, beside the canvas's frame of the same moment. This drawing's ink hides
      // what is under it, so there is no chart where the chip may not be asked.
      const bes = await page.evaluate(() => { const b = window.orbiflow.drawDo('beside'), u = window.orbiflow.draw().ui || {}; return b ? { ok: !!b.ok, why: b.why || '', mean: b.mean || 0, over: b.over || 0, block: b.block ? b.block.most : 0, tiles: !!(b.mesh && b.mesh.tiles), picked: !!u.picked, w: b.w || 0, h: b.h || 0 } : null; });
      // (the mean's limit goes by the picture's shorter side: the header, "the chip")
      const meanMost = 2.5 * Math.min(2, Math.max(1, 1788 / Math.max(1, Math.min(bes ? bes.w : 0, bes ? bes.h : 0))));
      want(bes && bes.ok && bes.block < 40 && bes.mean < meanMost && bes.over < 0.03, `the chip's frame beside the canvas's: ${!bes ? 'no answer' : bes.ok ? `mean ${bes.mean.toFixed(2)} of 255 (${meanMost.toFixed(2)} at most in a picture of ${bes.w} by ${bes.h}), a block ${bes.block.toFixed(1)}, ${(100 * bes.over).toFixed(2)} % of the pixels apart` : `not laid (${bes.why})`}`);
      want(bes && bes.picked, 'the cannon is not the chosen thing: no dashed ring was in the frames');
      const chipSay = bes && bes.ok ? `chip ${bes.mean.toFixed(2)}/${bes.block.toFixed(0)}${bes.tiles ? 't' : ''}` : 'chip —';
      let loopSay = '', playSay = '';
      if (!quick) {
        // a time offset that fits this surface's group (the first of a few that the page takes): the print loops,
        // and Solve has seams to close
        const tc = await page.evaluate(async () => {
          const o = window.orbiflow;
          for (const text of ['t2.1', 't3.1', 't2.1.1', 't2.0.1', 't4.1', 't5.1', 't2.1.1.1', 't2.0.0.1', 't6.1', 't7.1', 't2.1.0.1', 't3.1.1', 't3.1.2', 't3.0.1', 't2.1.0', 't2.0.1.1', 't2.1.1.0', 't4.1.1', 't2.1.1.1.1', 't2.0.0.0.1']) {
            o.tc(text);
            await new Promise((r) => setTimeout(r, 260));
            const a = o.tc();
            if (a.m > 1 && !a.info.problem && o.draw().loop) return { ...a, took: text };
          }
          o.tc('');
          return { m: 1, info: { problem: 'none of the offsets tried fits' } };
        });
        await frames(8); await page.waitForTimeout(250);
        s = await st();
        if (tc.m > 1 && !tc.info.problem) {
          want(s.loop, `a time offset: the print does not loop (index ${tc.index})`);
          const again = await act('solve', { show: false }); await frames(3);
          s = await st();
          want(s.open === 0 && s.seams === 0, `in a loop, Solve leaves ${s.open} open and ${s.seams} seams (gap ${s.gap.toExponential(1)})`);
          loopSay = `${tc.took} loop N=${s.N} ${again ? `${again.closed}c ${again.wheels}w` : ''}`;
        } else loopSay = `no time here (${tc.info.problem || 'm=1'})`;
        // Play: the drawing through the chart's shutter, with no ghost counted and no pop
        const m0 = await page.evaluate(() => { const m = window.orbiflow.draw().mesh || {}; return { chip: m.frames || 0, canvas: m.byCanvas || 0 }; });
        await page.evaluate(() => { const o = window.orbiflow; try { o.fidelity.reset(); } catch { /* no meter */ } o.goOn(true); });
        await page.waitForTimeout(1300);
        const mid = await page.evaluate(() => { const o = window.orbiflow, d = o.draw(), q = (f) => { try { return f(); } catch { return null; } }; const g = q(() => o.fidelity.get().ghost) || {}, b = q(() => o.motion.blurInfo()) || {}; const p = q(() => o.play()); return { playing: !!(p && p.kind === 'go'), shutter: d.shutter || '', why: d.why || '', ghostFrames: g.ghostFrames || 0, ghost: +(g.maxScore || 0).toFixed(2), blur: !!b.blurActive, pops: q(() => o.fidelity.get().pops && o.fidelity.get().pops.count) || 0 }; });
        if (shots) await page.screenshot({ path: path.join(shots, `${sig}-${chart}-play.png`.replace(/\*/g, 's')) });
        await page.evaluate(() => window.orbiflow.goOn(false)); await page.waitForTimeout(500);
        const m1 = await page.evaluate(() => { const m = window.orbiflow.draw().mesh || {}; return { chip: m.frames || 0, canvas: m.byCanvas || 0, why: m.why || '' }; });
        const byChip = m1.chip - m0.chip, byCanvas = m1.canvas - m0.canvas;
        playSay = mid.playing ? `play ${mid.shutter || 'sharp'}${mid.why ? ` (${mid.why})` : ''} ghost ${mid.ghost}/${mid.ghostFrames}f${byChip + byCanvas ? ` by ${byChip ? `chip ${byChip}` : ''}${byChip && byCanvas ? ', ' : ''}${byCanvas ? `canvas ${byCanvas}` : ''}` : ''}` : 'no play';
        want(!mid.playing || mid.ghostFrames === 0, `Play: ${mid.ghostFrames} ghost frames (${mid.ghost})`);
        // (a frame or two as Play begins are the pane's: while the picture moves a pixel and a half a frame or less
        // it does not blur, and asks the canvas for the print, as it does for every print. At a rate where the
        // whole of Play is that slow, ∗442 at 1 on a laptop, every frame is such a one, and nothing is blurred.)
        want(!mid.playing || PANE_CANVAS.has(chart) || byCanvas <= 2 || (!mid.blur && !m1.why), `Play: ${byCanvas} frames laid by the canvas, ${byChip} by the chip${m1.why ? ` (${m1.why})` : ''}${mid.blur ? ', and the pane blurs' : ''}`);
        await page.evaluate(() => window.orbiflow.tc('')); await frames(6);
      }
      if (shots) { await frames(6); await page.screenshot({ path: path.join(shots, `${sig}-${chart}.png`.replace(/\*/g, 's')) }); }
      if (first) {
        first = false;
        const before = (await st()).items;
        await act('save');
        // An address opened in the tab that is open. The page is not loaded again (only what follows the # is
        // new), and the address sets the view while nothing moves: until Sun 13 Dec 2026 the page's ghost meter
        // charged that view, whole, to the first picture of the next Play (LESSONS.md), which the next chart's Play
        // here would count.
        await open(`k=${encodeURIComponent(sig)}&print=draw&marks=0&chart=${chart}`);
        const same = await st();
        want(same.items === before && before > 0, `an address opened in the tab: ${before} things before, ${same.items} after`);
        // The page loaded again: the drawing is what the browser kept.
        await page.reload({ waitUntil: 'load' });
        await page.waitForFunction(() => window.orbiflow && window.orbiflow.state && window.orbiflow.state().sig !== undefined && window.orbiflow.draw().on, null, { timeout: 60000 });
        await page.waitForTimeout(700);
        const after = await st();
        want(after.items === before && before > 0, `reload: ${before} things before, ${after.items} after`);
      }
      want(!logs.length, `logged: ${[...new Set(logs)].slice(0, 2).join(' | ')}`);
      if (bad.length) { failed++; fails.push(`${sig} ${chart}`); }
      console.log(`${sig.padEnd(8)} ${chart.padEnd(9)} ${bad.length ? 'FAIL' : 'ok  '}${head.dec ? ' scissors' : ''} copies ${String(rest0.copies).padStart(4)} ${rest0.ms.toFixed(1).padStart(5)} ms  gap ${gap0.toFixed(2)} → ${freeSolve}  ${chipSay}${palmSay}  ${loopSay}  ${playSay}${bad.length ? `\n           ✗ ${bad.join('\n           ✗ ')}` : ''}`);
    }
    await ctx.close();
  }
} finally {
  await browser.close();
  server.close();
}
console.log(`${ran} charts of ${SIGS.length} surfaces at ${device.id} with a ${HAND}: ${failed ? `${failed} failed (${fails.join(', ')})` : 'none failed'}`);
process.exit(failed ? 1 : 0);

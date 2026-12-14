import path from 'node:path';
import { contextOf, pick as pickDevices } from '../../lib/devices.mjs';
import { section, browser, errors, ok, here } from '../harness.mjs';
import { stepped } from '../helpers/stepped.mjs';

// ---- his note of Sun 13 Dec 2026, 08:16, from his phone. Every one of the 14 strokes over the Jets that his phone had sent
// scored 0.52 to 0.54 on the page's own count of ghosts, and the count was right: the fluid's shutters had no soft end, so a long
// step left a hard edge at both ends of its smear, and the eye saw the jets twice. Found beside it: on a phone the smear of the
// one-pass charts was averaged as ink, and came out up to a fifth too dark; and at rest the sphere's fine window lit twelve copies
// of a jet and left the others dim. The first two are asked of the fluid by itself (tools/lib/jets-bench.js), at his screens'
// sizes, on every chart of every geometry; the last of the page.
section('his note of Sun 13 Dec 2026, 08:16, from his phone ("I just loaded it on my phone and I can see ghosting, and it\'s also reported in the telemetry"): a moving picture of the Jets is the mean, as light, of the sharp ones, over as long a time and with as soft an end as the rule asks, on every chart and at every size; every copy of a jet on the sphere is as bright as the next; and a stroke on his phone leaves no ghost', async () => {
  const err0 = errors.length, at = 'http://jets.test/';
  const alone = async (id, theme, what, views) => {
    const d = pickDevices(id)[0], phone = d.viewport.width < 600, ctx = await browser.newContext(contextOf(d, { colorScheme: theme })), page = await ctx.newPage();
    page.on('pageerror', (e) => errors.push(e.message));
    await page.route(at + '**', (route) => { const f = path.normalize(new URL(route.request().url()).pathname); return f === '/' ? route.fulfill({ contentType: 'text/html', body: '<!doctype html><body style="margin:0"><div style="position:relative"><canvas id="over"></canvas></div>' }) : route.fulfill({ contentType: 'text/javascript; charset=utf-8', path: path.join(here, '..', f) }); });
    await page.goto(at);
    const rows = await page.evaluate(async ({ what, ...o }) => (await import('/tools/lib/jets-bench.js'))[what](o), { what, views, dpr: d.dpr, dark: theme === 'dark', touch: !!d.touch, size: phone ? [421, 421] : [Math.min(1400, d.viewport.width), Math.min(860, d.viewport.height)], gpu: phone ? 'mobile_mid' : d.touch ? 'tablet_high' : 'desktop_high' });
    await ctx.close(); return rows;
  };
  const pct = (v, n = 1) => `${(100 * v).toFixed(n)}%`;

  // -- the moving picture against the sharp ones that go by while the shutter is open
  for (const [id, theme, want, views] of [
    ['pixel-10', 'dark', 20, [['3333', 'disc', 'drag', [14, 50]], ['3333', 'disc', 'drag', [30], 2.5], ['3333', 'klein', 'drag', [50]], ['3333', 'uhp', 'drag', [30]], ['2222', 'plane', 'drag', [14, 50]], ['2222', 'plane', 'drag', [30], 2.5], ['22∞', 'strip', 'drag', [50]], ['*632', 'plane', 'turn', [20]], ['6•', 'plane', 'turn', [20]], ['6•', 'logpolar', 'turn', [8, 20]], ['2222', 'riemann', 'drag', [14, 50]], ['2222', 'proj', 'drag', [30]], ['532', 'globe', 'drag', [14, 50]], ['532', 'stereo', 'drag', [14]], ['532', 'peirce', 'drag', [14]]]],
    ['pixel-10', 'light', 8, [['3333', 'disc', 'drag', [14, 50]], ['2222', 'plane', 'drag', [14]], ['6•', 'logpolar', 'turn', [20]], ['2222', 'riemann', 'drag', [14]], ['2222', 'proj', 'drag', [30]], ['532', 'globe', 'drag', [14, 50]]]],
    ['ipad-chrome', 'dark', 7, [['3333', 'disc', 'drag', [14, 50]], ['2222', 'plane', 'drag', [50]], ['6•', 'logpolar', 'turn', [20]], ['2222', 'riemann', 'drag', [50]], ['532', 'globe', 'drag', [14, 50]]]],
    ['laptop', 'dark', 5, [['3333', 'disc', 'drag', [14, 50]], ['3333', 'uhp', 'drag', [30]], ['22∞', 'strip', 'drag', [50]], ['532', 'globe', 'drag', [50]]]],
  ]) {
    const rows = await alone(id, theme, 'movingAgainstSharp', views), say = (r) => (r.why ? `${r.name}: ${r.why}` : `${r.name}: ${r.steps.toFixed(2)} steps of ${r.rule.toFixed(2)}, light ${pct(r.light)}, ${pct(r.off, 2)} of white apart where a sharp picture is ${pct(r.sharp, 2)}`);
    const long = rows.filter((r) => r.why || !(Math.abs(r.steps - r.rule) <= 0.05)), off = rows.filter((r) => r.why || !(Math.abs(r.light) < 0.075 && (r.off < 0.13 * r.sharp || r.off < 0.013)));
    ok(rows.length === want && long.length === 0, `at the size of ${id}, in the ${theme}: the shutter is open as long as the rule says, its soft end in it`, long.length ? long.map(say).join('; ') : `(${rows.length} strokes, 1 to ${Math.max(...rows.map((r) => r.steps)).toFixed(2)} steps)`);
    ok(rows.length === want && off.length === 0, `at the size of ${id}, in the ${theme}: what it shows is the mean of 72 sharp pictures, as bright and as near`, off.length ? off.map(say).join('; ') : `(light ${pct(Math.min(...rows.map((r) => r.light)))} to ${pct(Math.max(...rows.map((r) => r.light)))}; at most ${pct(Math.max(...rows.map((r) => r.off)), 2)} of white apart)`);
  }

  // -- the copies of a jet on the sphere, at rest
  for (const [id, want, views] of [['pixel-10', 6, [['532', 'stereo'], ['*532', 'stereo'], ['*432', 'stereo'], ['*227', 'stereo'], ['2*5', 'stereo'], ['77', 'stereo']]], ['ipad-chrome', 2, [['*532', 'stereo'], ['*227', 'stereo']]]]) {
    const rows = await alone(id, 'dark', 'copiesAlike', views), bad = rows.filter((r) => !(r.fine && r.seen >= 4 && r.least > 0.9 && r.most < 1.2 && !r.err)), say = (r) => `${r.name}: ${r.seen} copies, ${pct(r.least, 0)} to ${pct(r.most, 0)} of the middle one's light${r.fine ? '' : ', and no fine window'}${r.err ? `, WebGL error ${r.err}` : ''}`;
    ok(rows.length === want && bad.length === 0, `at the size of ${id}, at rest: the fine window lights every copy of a jet alike`, (bad.length ? bad : rows).map(say).join('; '));
  }

  // -- his view, his phone's size: strokes of every pace, counted by the page itself
  {
    const { ctx, page } = await stepped('k=3333&print=jets&theme=dark&marks=0&dec=0', 'pixel-10'), said = [], bad = [];
    for (const pace of [8, 14, 24, 40]) {
      const r = await page.evaluate(async (pace) => {
        const f = window.orbiflow, S = window.__step, c = document.getElementById('c2'), b = c.getBoundingClientRect(), seen = [];
        const hand = (type, x, down) => c.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, composed: true, clientX: x, clientY: b.top + b.height / 2, pointerId: 7, pointerType: 'touch', isPrimary: true, button: 0, buttons: down, pressure: down ? 0.5 : 0 }));
        await S.frames(60); f.fidelity.reset(); let x = b.left + b.width * 0.15; const g0 = f.fidelity.get().ghost.ghostFrames;
        await S.frame(() => hand('pointerdown', x, 1));
        for (let i = 0; i < 12 && x + pace < b.right - 8; i++) { x += pace * Math.min(1, (i + 1) / 3); await S.frame(() => hand('pointermove', x, 1)); seen.push(f.fidelity.get().ghost.maxScore || 0); }
        for (let i = 0; i < 12; i++) await S.frame(() => hand('pointermove', x, 1));
        await S.frame(() => hand('pointerup', x, 0)); await S.frames(40); const q = f.fidelity.get();
        return { most: Math.max(...seen), ghosts: q.ghost.ghostFrames - g0, moved: q.ghost.movingFrames, pops: q.events.map((e) => e.kind) };
      }, pace);
      const line = `${pace} px a frame: ${r.ghosts} ghosts in ${r.moved} frames, the worst ${r.most.toFixed(2)}, ${r.pops.length} pops ${r.pops.join(' ')}`;
      said.push(line); if (!(r.ghosts === 0 && r.moved >= 6 && r.pops.length === 0)) bad.push(line);
    }
    await ctx.close();
    ok(bad.length === 0 && said.length === 4, 'a stroke over the Jets of 3333 at his phone\'s size, at 8 to 40 px a frame: the page counts no ghost and no pop in it', (bad.length ? bad : said).join('; '));
  }
  ok(errors.length === err0, 'no error was logged', errors.slice(err0, err0 + 3).join(' | '));
}, 90);

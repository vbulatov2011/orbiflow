// node tools/globe-detail.mjs [index.html] [--device=laptop,ipad-chrome] [--all | --figures] [--light] [--check]
// n-1208-142309, n-1207-094703. Measure the picture on the moving frame,
// not shot(), which deliberately restores a sharp picture. Compare with
// the same poses at the same rate with only the shutter turned off.
import { pathToFileURL } from 'node:url';
import { loadPlaywright, resolveChromeBin } from './lib/playwright.mjs';
import { contextOf, pick } from './lib/devices.mjs';
import { clockInit } from './perf/motion-naturalness.mjs';

const args = process.argv.slice(2);
const url = pathToFileURL(args.find(s => !s.startsWith('--')) || 'docs/index.html');
const devices = pick(args.find(s => s.startsWith('--device='))?.slice(9) || 'laptop');
// n-1208-134935, 140138, 134704, n-1212-164447. A second orientation of
// the same ink, a much sparser globe, then the fastest turn with marks.
const figures = [
  'k=*432&print=chain&marks=0&v=-0.2234252_0.811147_-0.1351615_0.5233098&eye=3.05_0.553_1_2.663',
  'k=*432&print=chain&marks=0&eye=-0.625_-0.567_1_0.727',
  'k=222&print=scrolls&marks=0&eye=0.24_0.368_1_-0.077',
  'k=532&print=scrolls&v=-0.1816217_0.1725413_-0.0105662_0.9680555&eye=-0.443_0.316_1_0.468&rate=16',
  'k=*532&print=clocks&rate=16',
];
const views = args.includes('--figures') ? figures : [
  'k=*532&print=chain&marks=0',
  'k=532&print=chain&marks=0',
  'k=*225&print=jets&eye=-0.232_-0.909_1_-0.074',
  'k=237&p=012&c=&print=pebbles&marks=0&v=0_1.9676485491_0.3900257897_1.2108303249&eye=-0.151_-0.788_0.827_0.344',
];
if (args.includes('--all')) views.push(...figures, 'k=*532&print=jets', 'k=*432&print=pebbles', 'k=442&print=chain',
  'k=*225&print=jets&chart=peirce', 'k=*532&print=chain&rate=0.25');

async function measure(open) {
  const app = window.orbiflow, clock = window.__gm, dt = 1000 / 60;
  const frames = async n => { for (let i = 0; i < n; i++) await clock.step(dt); };
  await frames(15);
  if (!open) app.motion.set({ shutter: 0 });
  await frames(65);
  const gl = clock.gls.reduce((a, b) => a.canvas.width * a.canvas.height > b.canvas.width * b.canvas.height ? a : b);
  // Clocks and Scrolls put their exposure on another canvas. The sharp
  // control uses two transparent layers over the stage's ground instead.
  const clocks = app.clocks().on, sharp = document.querySelector('#clocks');
  const source = () => clocks ? document.querySelector('.clocks-gl:not([hidden])') || sharp : gl.canvas;
  const { width, height } = source();
  const n = clocks ? Math.floor(0.6 * Math.min(width, height)) : Math.min(384, width, height);
  const c = document.createElement('canvas');
  let ground = 'transparent';
  for (let el = sharp; clocks && el; el = el.parentElement) {
    const bg = getComputedStyle(el).backgroundColor;
    if (bg !== 'rgba(0, 0, 0, 0)' && bg !== 'transparent') { ground = bg; break; }
  }
  c.width = c.height = n;
  const ctx = c.getContext('2d', { willReadFrequently: true }), y = new Float32Array(n * n);
  // At native backing resolution: curvature of edges divided by their
  // contrast. Use the central crop so a sharp limb cannot mask soft ink.
  let curvature = 0, contrast = 0, exposed = 0, step = 0;
  app.sync.reset();
  for (let k = 0; k < 6; k++) {
    await frames(15);
    ctx.clearRect(0, 0, n, n);
    const paint = layer => ctx.drawImage(layer, (layer.width - n) >> 1, (layer.height - n) >> 1, n, n, 0, 0, n, n);
    const picture = source();
    if (picture === sharp) {
      ctx.fillStyle = ground;
      ctx.fillRect(0, 0, n, n);
      paint(sharp);
      paint(document.querySelector('#c2'));
    } else paint(picture);
    const p = ctx.getImageData(0, 0, n, n).data;
    for (let i = 0; i < y.length; i++) y[i] = 0.30 * p[4 * i] + 0.59 * p[4 * i + 1] + 0.11 * p[4 * i + 2];
    for (let row = 1; row < n - 1; row++) for (let x = 1; x < n - 1; x++) {
      const i = row * n + x;
      contrast += Math.hypot(y[i + 1] - y[i - 1], y[i + n] - y[i - n]);
      curvature += Math.hypot(y[i + 1] + y[i - 1] - 2 * y[i], y[i + n] + y[i - n] - 2 * y[i]);
    }
    step += app.fidelity.get().ghost.stepPx / 6;
    if (clocks ? picture !== sharp : app.motion.get().lastBlur) exposed++;
  }
  if (!app.play() || !contrast || clock.errs.length) throw Error('Missing moving image ' + clock.errs);
  const { sig, print, chart } = app.state(), { grade, ppt } = app.fidelity.get();
  const { mark, skips } = app.sync.get(), { blurPasses, effectiveTaps, marksInTex } = app.motion.blurInfo();
  const pose = app.play().done;
  await clock.step(2 * dt);
  await frames(8);
  return { sig, print, chart, grade, ppt, exposed, step, detail: curvature / contrast,
    pose, blurPasses, effectiveTaps, marksInTex, width, height, face: mark.face, skips, afterGap: app.sync.get().skips };
}

const { chromium } = await loadPlaywright();
const browser = await chromium.launch({ executablePath: resolveChromeBin(), args: ['--enable-webgl', '--ignore-gpu-blocklist'] });
try {
  for (const dev of devices) for (const hash of views) {
    const pass = async open => {
      const page = await browser.newPage(contextOf(dev, { colorScheme: args.includes('--light') ? 'light' : 'dark' }));
      try {
        await page.addInitScript(clockInit);
        await page.goto(url + '#' + hash + '&play=1');
        return await page.evaluate(measure, open);
      } finally { await page.close(); }
    };
    const shown = await pass(true), control = await pass(false);
    if (control.exposed || Math.abs(shown.step - control.step) > 0.05 || Math.abs(shown.pose - control.pose) > 1e-8 ||
        shown.width !== control.width || shown.height !== control.height) throw Error('Unmatched control for ' + hash);
    console.log(dev.id, hash, JSON.stringify({ ...shown, control: control.grade, retained: shown.detail / control.detail }));
  }
} finally { await browser.close(); }

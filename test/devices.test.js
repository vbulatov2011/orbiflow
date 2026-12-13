// The one table of his screens (tools/lib/devices.mjs) and the contact sheet made from it
// (tools/lib/contact-sheet.mjs), without a browser.
import test from 'node:test';
import assert from 'node:assert/strict';
import { DEVICES, pick, contextOf } from '../tools/lib/devices.mjs';
import { viewsOf, fileOf, sheetHtml } from '../tools/lib/contact-sheet.mjs';

test('the table holds his five devices at the sizes they reported, and the page\'s sizes in Spacesheep\'s frame', () => {
  const size = (id) => { const d = DEVICES.find((x) => x.id === id); return `${d.viewport.width}x${d.viewport.height}@${d.dpr}`; };
  assert.equal(size('laptop'), '1705x1082@2');
  assert.equal(size('ipad-chrome'), '1376x894@2');
  assert.equal(size('ipad-safari'), '1376x900@2');
  assert.equal(size('pixel-10'), '443x771@2.44');
  assert.equal(size('pixel-9'), '448x875@2.25');
  assert.equal(size('ipad-frame'), '1376x836@2');
  assert.equal(size('pixel-10-frame'), '443x721@2.44');
  assert.equal(new Set(DEVICES.map((d) => d.id)).size, DEVICES.length);
  for (const d of DEVICES) {
    assert.ok(d.name && d.inputs.length && (d.engine === 'chromium' || d.engine === 'webkit'), d.id);
    assert.ok(d.host === 'pages' || (d.host === 'frame' && DEVICES.some((x) => x.id === d.of && x.host === 'pages')), d.id);
    // a frame is never larger than its device's own window in both directions
    if (d.host === 'frame') { const o = DEVICES.find((x) => x.id === d.of); assert.ok(d.viewport.width <= o.viewport.width || d.viewport.height <= o.viewport.height, d.id); }
  }
  // Chrome on an iPad is WebKit: a Chromium still there says the layout and nothing of the drawing
  assert.equal(DEVICES.find((d) => d.id === 'ipad-chrome').engine, 'webkit');
});

test('a command picks its devices: each one\'s own window by default, the frames, all, or by id', () => {
  assert.deepEqual(pick().map((d) => d.id), ['laptop', 'ipad-chrome', 'ipad-safari', 'pixel-10', 'pixel-9']);
  assert.equal(pick('frame').length, 4);
  assert.equal(pick('all').length, DEVICES.length);
  assert.deepEqual(pick('pixel-10,laptop,pixel-10').map((d) => d.id), ['pixel-10', 'laptop']);
  assert.throws(() => pick('pixel-11'), /no such device: pixel-11/);
});

test('a browser context stands at a device\'s size: touch on what is touched, a phone as a phone', () => {
  const phone = contextOf(DEVICES.find((d) => d.id === 'pixel-10'), { colorScheme: 'light' });
  assert.deepEqual(phone, { viewport: { width: 443, height: 771 }, deviceScaleFactor: 2.44, hasTouch: true, isMobile: true, colorScheme: 'light' });
  const pad = contextOf(DEVICES.find((d) => d.id === 'ipad-chrome'));
  assert.deepEqual([pad.hasTouch, pad.isMobile, pad.colorScheme], [true, false, 'dark']);
  const lap = contextOf(DEVICES.find((d) => d.id === 'laptop'));
  assert.deepEqual([lap.hasTouch, lap.isMobile, lap.deviceScaleFactor], [false, false, 2]);
});

test('a sheet\'s views are the page\'s own list of prints on its first surface, and the surface tab', () => {
  const first = { address: 'k=3333&p=01a.a23&c=2.63392_0_0&print=jets', print: 'jets', prints: ['chain', 'commas', 'jets', 'waves', 'clocks'], listed: ['chain', 'jets', 'clocks'] };
  const views = viewsOf(first);
  assert.deepEqual(views.map((v) => v.label), ['chain', 'jets', 'clocks', 'surface tab']);
  assert.equal(views[1].hash, 'k=3333&print=jets');
  assert.equal(views[3].hash, 'k=3333&print=jets&tab=surface');
  // a page that lists nothing for the surface: every print it has
  assert.equal(viewsOf({ ...first, listed: [] }).length, 6);
  // an address with no surface in it
  assert.equal(viewsOf({ address: '', print: 'jets', prints: ['jets'] })[0].hash, 'print=jets');
});

test('a still\'s file name takes any view\'s words', () => {
  assert.equal(fileOf('pixel-10', 'dark', 'surface tab'), 'pixel-10/dark/surface_tab.jpg');
  assert.equal(fileOf('laptop', 'light', 'k=23i&chart=uhp&print=drops'), 'laptop/light/k_23i_chart_uhp_print_drops.jpg');
  assert.match(fileOf('laptop', 'light', '***'), /^laptop\/light\/view-[a-z0-9]+\.jpg$/);
  // (two views never share a still: zooms of one long view, and signatures that differ in a star alone)
  const long = 'k=*2222&e=1.41421&chart=riemann&marks=0&tc=c2.1.0.0.0&ball=0.9985_0.02_0.03_0.04&print=clocks&z=';
  const names = [`${long}8`, `${long}1`, `${long}0.35`, 'k=*5•', 'k=5•', 'k=5'].map((v) => fileOf('laptop', 'light', v));
  assert.equal(new Set(names).size, names.length, names.join(' '));
  assert.ok(names.every((f) => /^laptop\/light\/[\w.-]{1,90}\.jpg$/.test(f)), names.join(' '));
});

test('the sheet names each fault and says what it is not', () => {
  const devices = pick('pixel-10,laptop'), themes = ['dark'], views = [{ label: 'jets' }, { label: 'surface tab' }];
  const cells = [
    { device: 'pixel-10', theme: 'dark', view: 'jets', file: 'pixel-10/dark/jets.jpg', notes: ['runs 12 px off the side'], ok: false },
    { device: 'laptop', theme: 'dark', view: 'jets', file: 'laptop/dark/jets.jpg', notes: [], ok: true },
    { device: 'laptop', theme: 'dark', view: 'surface tab', file: 'laptop/dark/surface_tab.jpg', notes: ['shows chain: <b> is not offered here'], ok: true },
  ];
  const html = sheetHtml({ cells, devices, themes, views, build: '161e072', source: 'the local build', at: new Date('2026-12-12T02:30:00Z') });
  assert.match(html, /build 161e072/);
  assert.match(html, /1 with a fault a machine can name/);
  assert.match(html, /class="fault">runs 12 px off the side/);
  assert.match(html, /443×771 at 2\.44×/);
  assert.match(html, /&lt;b&gt; is not offered here/);
  assert.ok(!html.includes('<b> is not'));
  assert.match(html, /Not his devices/);
  assert.match(sheetHtml({ cells: cells.slice(1), devices, themes, views, build: '', source: 'x', at: null }), /No still runs off the side/);
});

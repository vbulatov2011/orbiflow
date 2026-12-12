// devices.mjs — the screens the page is used on: one table for every check, sweep and still to read.
//
// The sizes are the viewports his devices reported to the telemetry from 6 to 11 Dec 2026 (CSS pixels, and the
// ratio of device pixels to them). On Spacesheep the page sits in a frame, which is smaller than the window: those
// sizes are profiles of their own. Why one table: until then the browser checks used over 60 sizes, a phone size
// he does not use in about 50 sections, and none at his laptop's, his iPad Chrome's or the Pixel 10's size; 6 of
// the 11 interface faults that came back to him did so because a check had pinned one case
// (docs/reports/why-you-find-problems-first, sections 4 and 6).
//
// `engine` is the browser engine on the device. Chrome on an iPad is WebKit: a still or a check made in Chromium
// at the iPad's size says how the page is laid out there, and nothing of how WebKit draws or times it.

/**
 * @typedef {object} Device
 * @property {string} id        a short name for a command line
 * @property {string} name      as he would say it
 * @property {{ width: number, height: number }} viewport   CSS pixels
 * @property {number} dpr       device pixels to a CSS pixel
 * @property {number|null} hz   the refresh rate the page ran at there; null where it was not read
 * @property {'chromium'|'webkit'} engine
 * @property {boolean} touch
 * @property {string[]} inputs  what a hand does there
 * @property {'pages'|'frame'} host   the window on GitHub Pages, or Spacesheep's frame
 * @property {string} [of]      for a frame: the device's own profile
 */

/** @type {Device[]} */
export const DEVICES = [
  { id: 'laptop', name: 'the laptop, Chrome', viewport: { width: 1705, height: 1082 }, dpr: 2, hz: 60, engine: 'chromium', touch: false, inputs: ['mouse wheel', 'trackpad', 'keyboard'], host: 'pages' },
  { id: 'ipad-chrome', name: 'the iPad, Chrome', viewport: { width: 1376, height: 894 }, dpr: 2, hz: 120, engine: 'webkit', touch: true, inputs: ['finger', 'two fingers', 'pencil'], host: 'pages' },
  { id: 'ipad-safari', name: 'the iPad, Safari', viewport: { width: 1376, height: 900 }, dpr: 2, hz: null, engine: 'webkit', touch: true, inputs: ['finger', 'two fingers', 'pencil'], host: 'pages' },
  { id: 'pixel-10', name: 'the Pixel 10', viewport: { width: 443, height: 771 }, dpr: 2.44, hz: null, engine: 'chromium', touch: true, inputs: ['finger', 'two fingers'], host: 'pages' },
  { id: 'pixel-9', name: 'the Pixel 9', viewport: { width: 448, height: 875 }, dpr: 2.25, hz: 60, engine: 'chromium', touch: true, inputs: ['finger', 'two fingers'], host: 'pages' },
  // the same devices with the page in Spacesheep's frame
  { id: 'laptop-frame', name: 'the laptop, in Spacesheep\'s frame', viewport: { width: 1325, height: 1082 }, dpr: 2, hz: 60, engine: 'chromium', touch: false, inputs: ['mouse wheel', 'trackpad', 'keyboard'], host: 'frame', of: 'laptop' },
  { id: 'laptop-frame-wide', name: 'the laptop, in Spacesheep\'s frame, a wide window', viewport: { width: 1920, height: 929 }, dpr: 2, hz: 60, engine: 'chromium', touch: false, inputs: ['mouse wheel', 'trackpad', 'keyboard'], host: 'frame', of: 'laptop' },
  { id: 'ipad-frame', name: 'the iPad, Chrome, in Spacesheep\'s frame', viewport: { width: 1376, height: 836 }, dpr: 2, hz: 120, engine: 'webkit', touch: true, inputs: ['finger', 'two fingers', 'pencil'], host: 'frame', of: 'ipad-chrome' },
  { id: 'pixel-10-frame', name: 'the Pixel 10, in Spacesheep\'s frame', viewport: { width: 443, height: 721 }, dpr: 2.44, hz: null, engine: 'chromium', touch: true, inputs: ['finger', 'two fingers'], host: 'frame', of: 'pixel-10' },
];

/** The profiles a command asks for: `all`, `pages` (the default: each device's own window), `frame`, or ids. */
export function pick(spec = 'pages') {
  const want = String(spec || 'pages').split(',').map((s) => s.trim()).filter(Boolean);
  const out = [];
  for (const w of want) {
    const some = w === 'all' ? DEVICES : w === 'pages' || w === 'frame' ? DEVICES.filter((d) => d.host === w) : DEVICES.filter((d) => d.id === w);
    if (!some.length) throw new Error(`no such device: ${w} (${DEVICES.map((d) => d.id).join(', ')}, or all, pages, frame)`);
    for (const d of some) if (!out.includes(d)) out.push(d);
  }
  return out;
}

/** What a Playwright context is given to stand at a device's size. The engine stays the caller's. */
export function contextOf(device, { colorScheme = 'dark' } = {}) {
  const phone = device.viewport.width < 600;
  return {
    viewport: { ...device.viewport }, deviceScaleFactor: device.dpr, hasTouch: device.touch, isMobile: device.touch && phone, colorScheme,
  };
}

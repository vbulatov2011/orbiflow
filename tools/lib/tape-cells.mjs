// tape-cells.mjs — the cells of the GL tape: which runs tools/plan-tape.mjs plays, and why each is there.
//
// A cell is one run: an engine, a device row, a level, a view (surface, chart, the picture's size, zoom), what the
// hand does, and what the address sets. The same cell played twice gives the same tape (tools/lib/gl-tape.mjs).
//
// The list is not the whole product of its axes: that is millions of runs, most of them alike. It is built from what
// the decisions in src/ read (the ten readers' inventories of Sun 13 Dec 2026: 1,102 decision sites, each with its
// inputs), so that every input is varied and every pair of the main ones stands together in some cell:
//
//   1. a covering array: every pair of values of device row, level, view, motion and print is in at least one cell
//      (a greedy all-pairs design, the same on every machine);
//   2. the thresholds: for each pixel count and canvas side a decision compares with, a picture just under it and one
//      just over, on the device rows and views that decision reads;
//   3. what the address sets: each flag and knob the engines read, off its default, on a few views;
//   4. what the card offers: each capability the engines probe, taken away, on the views that use it;
//   5. the classes a unit test dresses and no device has (an engine handed `gpuClass` by its caller).
//
// A device row is a class of device, never a device: a made-up window and screen of that class and a renderer string
// of the kind src/governor.js classifies. No id, serial or address of any real device is here.

// ---- device rows -----------------------------------------------------------------------------------------------------

const UA = {
  mac: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36',
  win: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36',
  ipadChrome: 'Mozilla/5.0 (iPad; CPU OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/143.0.0.0 Mobile/15E148 Safari/604.1',
  ipadSafari: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.6 Safari/605.1.15',
  android: 'Mozilla/5.0 (Linux; Android 16; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36',
  androidTablet: 'Mozilla/5.0 (Linux; Android 16; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36',
  iphone: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.6 Mobile/15E148 Safari/604.1',
};
// (what a card of the class offers; a row may take some away)
const DESKTOP = { maxTextureSize: 16384, maxDrawBuffers: 8, maxColorAttachments: 8, parallelCompile: true, compileMs: 6, timerQuery: true, anisotropy: 16 };
const APPLE_MOBILE = { maxTextureSize: 16384, maxDrawBuffers: 8, maxColorAttachments: 8, parallelCompile: true, compileMs: 10, timerQuery: false, anisotropy: 16, maxTileBytes: 64 };
const ANDROID = { maxTextureSize: 8192, maxDrawBuffers: 8, maxColorAttachments: 8, parallelCompile: true, compileMs: 18, timerQuery: true, anisotropy: 16 };

/**
 * The rows. `klass`: what classifyGpu (src/governor.js) makes of the row (written here to be checked, never to be
 * trusted: test/gl-tape.test.js asks the classifier). `form`: phone, tablet or desk, as detectDevice tells them
 * (the window's and the screen's shorter side, the pointer). `real`: a class of device that exists; false for a row
 * that only dresses a combination the classifier can give and no device has.
 */
export const DEVICE_ROWS = Object.freeze({
  // desktop_high
  'desk-high': { klass: 'desktop_high', form: 'desk', real: true, win: [1705, 1082], screen: [1728, 1117], dpr: 2, hz: 60, coarse: false, ua: UA.mac, caps: { ...DESKTOP, renderer: 'Apple M3 Max' } },
  'desk-high-1x': { klass: 'desktop_high', form: 'desk', real: true, win: [1920, 969], screen: [1920, 1080], dpr: 1, hz: 60, coarse: false, ua: UA.win, caps: { ...DESKTOP, renderer: 'ANGLE (NVIDIA, NVIDIA GeForce RTX 4070 Direct3D11 vs_5_0 ps_5_0, D3D11)' } },
  'desk-masked': { klass: 'desktop_high', form: 'desk', real: true, win: [1440, 820], screen: [1440, 900], dpr: 2, hz: 60, coarse: false, ua: UA.mac, caps: { ...DESKTOP, renderer: '', debugRendererInfo: false } },
  // desktop_igpu
  'desk-igpu': { klass: 'desktop_igpu', form: 'desk', real: true, win: [1440, 820], screen: [1440, 900], dpr: 2, hz: 60, coarse: false, ua: UA.mac, caps: { ...DESKTOP, renderer: 'Intel(R) Iris(TM) Plus Graphics', compileMs: 30 } },
  'desk-igpu-touch': { klass: 'desktop_igpu', form: 'tablet', real: true, win: [1280, 800], screen: [1280, 800], dpr: 1.5, hz: 60, coarse: true, ua: UA.win, caps: { ...DESKTOP, renderer: 'ANGLE (Intel, Intel(R) UHD Graphics 620 Direct3D11 vs_5_0 ps_5_0, D3D11)', compileMs: 30 } },
  // tablet_high
  'tablet-high': { klass: 'tablet_high', form: 'tablet', real: true, win: [1376, 894], screen: [1024, 1366], dpr: 2, hz: 120, coarse: true, ua: UA.ipadChrome, maxTouchPoints: 5, caps: { ...APPLE_MOBILE, renderer: 'Apple GPU' } },
  'tablet-high-safari': { klass: 'tablet_high', form: 'tablet', real: true, win: [1376, 900], screen: [1024, 1366], dpr: 2, hz: 120, coarse: true, ua: UA.ipadSafari, maxTouchPoints: 5, caps: { ...APPLE_MOBILE, renderer: 'Apple GPU', parallelCompile: false } },
  // (the same tablet in a narrow window beside another app: the engine's detector calls it a phone, the governor's does not)
  'tablet-high-split': { klass: 'mobile_mid', form: 'phone', real: true, win: [486, 894], screen: [1024, 1366], dpr: 2, hz: 120, coarse: true, ua: UA.ipadChrome, maxTouchPoints: 5, caps: { ...APPLE_MOBILE, renderer: 'Apple GPU' } },
  // mobile_mid
  'tablet-mid': { klass: 'mobile_mid', form: 'tablet', real: true, win: [1280, 752], screen: [800, 1280], dpr: 2, hz: 60, coarse: true, ua: UA.androidTablet, caps: { ...ANDROID, renderer: 'Mali-G715' } },
  'tablet-apple-old': { klass: 'mobile_mid', form: 'tablet', real: true, win: [1024, 704], screen: [768, 1024], dpr: 2, hz: 60, coarse: true, ua: UA.ipadSafari, maxTouchPoints: 5, caps: { ...APPLE_MOBILE, renderer: 'Apple GPU', maxTextureSize: 8192 } },
  'phone-mid': { klass: 'mobile_mid', form: 'phone', real: true, win: [448, 875], screen: [448, 998], dpr: 2.25, hz: 60, coarse: true, ua: UA.android, caps: { ...ANDROID, renderer: 'Mali-G715' } },
  'phone-mid-wide': { klass: 'mobile_mid', form: 'phone', real: true, win: [875, 448], screen: [998, 448], dpr: 2.25, hz: 60, coarse: true, ua: UA.android, caps: { ...ANDROID, renderer: 'Mali-G715' } },
  'phone-apple': { klass: 'mobile_mid', form: 'phone', real: true, win: [430, 739], screen: [430, 932], dpr: 3, hz: 120, coarse: true, ua: UA.iphone, maxTouchPoints: 5, caps: { ...APPLE_MOBILE, renderer: 'Apple GPU', maxTextureSize: 16384 } },
  // a PowerVR D-Series phone: mobile_mid, and its own floor and budgets
  'phone-powervr': { klass: 'mobile_mid', form: 'phone', real: true, win: [443, 771], screen: [443, 985], dpr: 2.44, hz: 60, coarse: true, ua: UA.android, caps: { ...ANDROID, renderer: 'PowerVR D-Series DXT-48-1536', timerQuery: false, compileMs: 25 } },
  // mobile_low
  'phone-low': { klass: 'mobile_low', form: 'phone', real: true, win: [412, 780], screen: [412, 915], dpr: 2.6, hz: 60, coarse: true, ua: UA.android, caps: { ...ANDROID, renderer: 'Mali-G78', maxTextureSize: 4096, maxDrawBuffers: 4, maxColorAttachments: 4, compileMs: 40 } },
  'tablet-low': { klass: 'mobile_low', form: 'tablet', real: true, win: [1280, 752], screen: [800, 1280], dpr: 1.5, hz: 60, coarse: true, ua: UA.androidTablet, caps: { ...ANDROID, renderer: 'Adreno (TM) 610', maxTextureSize: 4096, compileMs: 40 } },
  // combinations the classifier gives and no device has: a unit test dresses them, and the engines' rules answer for them
  'dress-high-phone': { klass: 'desktop_high', form: 'phone', real: false, win: [430, 739], screen: [430, 932], dpr: 3, hz: 60, coarse: true, ua: UA.iphone, caps: { ...DESKTOP, renderer: 'Apple M3 Max' } },
  'dress-high-touch': { klass: 'desktop_high', form: 'tablet', real: false, win: [1376, 894], screen: [1024, 1366], dpr: 2, hz: 60, coarse: true, ua: UA.ipadChrome, caps: { ...DESKTOP, renderer: 'Apple M3 Max' } },
  'dress-low-desk': { klass: 'desktop_high', form: 'desk', real: false, win: [1440, 820], screen: [1440, 900], dpr: 2, hz: 60, coarse: false, ua: UA.win, caps: { ...ANDROID, renderer: 'Mali-G78' } },
  'dress-small-desk': { klass: 'desktop_high', form: 'phone', real: false, win: [480, 760], screen: [480, 800], dpr: 1, hz: 60, coarse: false, ua: UA.win, caps: { ...DESKTOP, renderer: 'Apple M3 Max' } },
});

// ---- views -----------------------------------------------------------------------------------------------------------

/**
 * A view: a surface by its signature and the chart it is drawn in. `kind`: H, E or S. `what`: the kind of surface a
 * decision asks about (a cusp, a funnel, a frieze in its ring, a rosette, a colour symmetry, a wide torus …).
 */
export const VIEWS = Object.freeze({
  'H-disc': { sig: '3333', chart: 'disc', kind: 'H', what: 'hyperbolic, the disc' },
  'H-uhp': { sig: '3333', chart: 'uhp', kind: 'H', what: 'hyperbolic, the half-plane' },
  'H-klein': { sig: '*642', chart: 'klein', kind: 'H', what: 'hyperbolic, Klein' },
  'H-tri-disc': { sig: '*642', chart: 'disc', kind: 'H', what: 'hyperbolic, a small triangle (a narrow piece)' },
  'H-cusp-disc': { sig: '2∞∞', chart: 'disc', kind: 'H', what: 'two cusps, the disc' },
  'H-cusp-uhp': { sig: '∞∞∞', chart: 'uhp', kind: 'H', what: 'three cusps, the half-plane' },
  'H-cusp-klein': { sig: '222∞', chart: 'klein', kind: 'H', what: 'a cusp, Klein' },
  'H-funnel-disc': { sig: 'fff', chart: 'disc', kind: 'H', what: 'funnels, the disc' },
  'H-funnel-uhp': { sig: '22f', chart: 'uhp', kind: 'H', what: 'a funnel, the half-plane' },
  'H-colour-disc': { sig: '*238c', chart: 'disc', kind: 'H', what: 'a colour symmetry, the disc' },
  'H-colour-uhp': { sig: '*238c', chart: 'uhp', kind: 'H', what: 'a colour symmetry, the half-plane' },
  'E-narrow': { sig: '2222', chart: 'plane', kind: 'E', what: 'a wallpaper, a narrow torus' },
  'E-wide': { sig: '*632', chart: 'plane', kind: 'E', what: 'a wallpaper, a wide torus' },
  'E-wide-4s2': { sig: '4*2', chart: 'plane', kind: 'E', what: 'a wallpaper, a wide torus with mirrors' },
  'E-proj': { sig: '2222', chart: 'proj', kind: 'E', what: 'a wallpaper, projected' },
  'E-riemann': { sig: '333', chart: 'riemann', kind: 'E', what: 'a wallpaper on the ball' },
  'E-frieze-ring': { sig: '∞∞', chart: 'ring', kind: 'E', what: 'a frieze in its ring' },
  'E-frieze-plane': { sig: '*∞∞', chart: 'plane', kind: 'E', what: 'a frieze in the plane' },
  'E-frieze-logpolar': { sig: '22∞', chart: 'logpolar', kind: 'E', what: 'a frieze, log-polar' },
  'E-rosette': { sig: '*5•', chart: 'plane', kind: 'E', what: 'a rosette with mirrors' },
  'E-rosette-3': { sig: '3•', chart: 'plane', kind: 'E', what: 'a rosette' },
  'E-rosette-riemann': { sig: '3•', chart: 'riemann', kind: 'E', what: 'a rosette on the ball' },
  'S-globe': { sig: '*532', chart: 'globe', kind: 'S', what: 'a sphere on the globe' },
  'S-globe-332': { sig: '332', chart: 'globe', kind: 'S', what: 'a sphere on the globe, no mirrors' },
  'S-stereo': { sig: '2*2', chart: 'stereo', kind: 'S', what: 'a sphere, stereographic' },
  'S-peirce': { sig: '*332', chart: 'peirce', kind: 'S', what: 'a sphere, Peirce' },
  'S-lambert': { sig: '532', chart: 'lambert', kind: 'S', what: 'a sphere, Lambert' },
  'S-projdisc': { sig: '*22', chart: 'projdisc', kind: 'S', what: 'a sphere, the projective disc' },
});

// ---- motions ---------------------------------------------------------------------------------------------------------

/**
 * A motion: segments of beats. A segment: `n` pictures; `v` the picture's speed at its middle in CSS px a second and
 * `dir` its direction (radians); `hand`: 'mouse' (held down), 'touch' (a finger down), 'coast' (let go, after a mouse),
 * 'fling' (let go, after a finger), 'play' (Play, with `rate`), or none (rest); `zoom`: the factor the zoom is
 * multiplied by over the segment; `late`: every `late`-th picture comes a refresh late; `do`: things done at the
 * segment's first picture ({ tier }, { gpuMs, fenceLagMs }, { noteMotion }, { noteRest }, { resize: [w, h] },
 * { theme }), `each`: at every picture ({ slider }, { paint }).
 */
export const MOTIONS = Object.freeze({
  rest: [{ n: 36 }],
  drag: [{ n: 8 }, { n: 22, v: 520, dir: 0.4, hand: 'mouse' }, { n: 10, v: 240, dir: 0.4, hand: 'coast' }, { n: 16 }],
  'drag-slow': [{ n: 8 }, { n: 26, v: 90, dir: 2.2, hand: 'mouse' }, { n: 14 }],
  finger: [{ n: 8 }, { n: 16, v: 900, dir: -1.2, hand: 'touch' }, { n: 14, v: 1700, dir: -1.2, hand: 'touch' }, { n: 12, v: 700, dir: -1.2, hand: 'fling' }, { n: 18 }],
  'finger-late': [{ n: 8 }, { n: 30, v: 1400, dir: 0.9, hand: 'touch', late: 3 }, { n: 10, v: 500, dir: 0.9, hand: 'fling' }, { n: 14 }],
  play1: [{ n: 6 }, { n: 44, v: 190, dir: 0, hand: 'play', rate: 1 }, { n: 10 }],
  play16: [{ n: 6 }, { n: 44, v: 3040, dir: 0, hand: 'play', rate: 16 }, { n: 10 }],
  zoom: [{ n: 8 }, { n: 30, zoom: 7.2, hand: 'mouse' }, { n: 22 }, { n: 14, v: 300, dir: 1.0, hand: 'mouse' }, { n: 16, zoom: 1 / 7.2, hand: 'mouse' }, { n: 10 }],
  'zoom-finger': [{ n: 8 }, { n: 26, zoom: 5.5, hand: 'touch' }, { n: 18 }, { n: 16, v: 800, dir: 2.6, hand: 'touch' }, { n: 12 }],
  slider: [{ n: 10 }, { n: 28, each: { slider: 0.012 } }, { n: 16 }],
  heat: [{ n: 8 }, { n: 16, v: 420, dir: 0.2, hand: 'mouse' }, { n: 26, v: 420, dir: 0.2, hand: 'mouse', do: { gpuMs: 15.5, fenceLagMs: 22 } }, { n: 44, v: 420, dir: 0.2, hand: 'mouse', do: { gpuMs: 4, fenceLagMs: 0 } }, { n: 8 }],
  'heat-finger': [{ n: 8 }, { n: 20, v: 1100, dir: 1.9, hand: 'touch', do: { gpuMs: 16, fenceLagMs: 24 } }, { n: 40, v: 1100, dir: 1.9, hand: 'touch', do: { gpuMs: 3, fenceLagMs: 0 } }, { n: 10 }],
  'level-down': [{ n: 8 }, { n: 14, v: 600, dir: 0.7, hand: 'mouse' }, { n: 18, v: 600, dir: 0.7, hand: 'mouse', do: { tierUp: 1 } }, { n: 12, do: { tierUp: 1 } }, { n: 12, do: { tierUp: -2 } }, { n: 8 }],
  'level-auto': [{ n: 8 }, { n: 20, v: 1300, dir: 0.3, hand: 'touch', do: { noteMotion: true } }, { n: 14 }, { n: 10, do: { noteRest: true } }, { n: 8 }],
  paint: [{ n: 8 }, { n: 22, each: { paint: [0.012, 0.007] }, hand: 'paint' }, { n: 14 }, { n: 4, do: { tap: [0.62, 0.4] } }, { n: 12 }],
  resize: [{ n: 10 }, { n: 12, do: { resize: 0.82 } }, { n: 12, do: { resize: 1 / 0.82 } }, { n: 8 }],
});

// ---- cells -----------------------------------------------------------------------------------------------------------

const idOf = (c) => [c.engine, c.device, 'L' + c.level, c.view, c.size ? c.size.join('x') : 'win', c.motion, c.print || '-', c.opt || '', c.q || '', c.caps ? Object.entries(c.caps).map(([k, v]) => k + '=' + v).join(',') : '', c.dress || '', c.zoom && c.zoom !== 1 ? 'z' + c.zoom : '', c.tc || '', c.theme || '']
  .join('/').replace(/\/+$/, '');

/** A cell with its device row and view written out, as a player needs it. */
export function resolveCell(cell) {
  const dev = DEVICE_ROWS[cell.device];
  if (!dev) throw new Error('tape-cells: no such device row: ' + cell.device);
  const view = VIEWS[cell.view];
  if (!view) throw new Error('tape-cells: no such view: ' + cell.view);
  const motion = MOTIONS[cell.motion];
  if (!motion) throw new Error('tape-cells: no such motion: ' + cell.motion);
  return { ...cell, id: cell.id || idOf(cell), dev: { ...dev, caps: { ...dev.caps, ...(cell.caps || {}) } }, viewSpec: view, script: motion };
}

/** The levels a class reaches by itself (the governor's start and its most, src/governor.js classifyGpu); the others only `?tier=` reaches. */
export function levelsReached(row) {
  const powervr = /PowerVR D-Series/i.test(row.caps.renderer || '');
  if (row.klass === 'desktop_high') return [0];
  if (row.klass === 'desktop_igpu') return [1, 2];
  if (row.klass === 'tablet_high') return [0, 1, 2];
  if (row.klass === 'mobile_low') return [2];
  if (powervr) return [1, 2];
  return row.form === 'phone' ? [0, 1, 2] : [0, 1, 2];
}

/** A greedy all-pairs design over named axes: every pair of values of two axes stands together in some row. The same on every machine. */
export function allPairs(axes, { allow = () => true, seed = 7 } = {}) {
  const names = Object.keys(axes);
  const need = new Set();
  for (let i = 0; i < names.length; i++) for (let j = i + 1; j < names.length; j++) for (const a of axes[names[i]]) for (const b of axes[names[j]]) need.add(`${i}=${a}|${j}=${b}`);
  let s = seed >>> 0;
  const rnd = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
  const rows = [];
  const gain = (row) => { let g = 0; for (let i = 0; i < names.length; i++) for (let j = i + 1; j < names.length; j++) if (row[names[i]] !== undefined && row[names[j]] !== undefined && need.has(`${i}=${row[names[i]]}|${j}=${row[names[j]]}`)) g++; return g; };
  for (let guard = 0; need.size > 0 && guard < 20000; guard++) {
    let best = null, bestGain = -1;
    for (let tries = 0; tries < 48; tries++) {
      // start from a pair that is still wanted, fill the rest greedily
      const want = [...need][Math.floor(rnd() * need.size)];
      const [p, q] = want.split('|');
      const row = {};
      for (const part of [p, q]) { const eq = part.indexOf('='); row[names[Number(part.slice(0, eq))]] = coerce(axes, names[Number(part.slice(0, eq))], part.slice(eq + 1)); }
      const order = names.filter((n) => row[n] === undefined).sort(() => rnd() - 0.5);
      for (const n of order) {
        let pick = null, pickGain = -1;
        for (const v of axes[n]) { row[n] = v; const g = gain(row) + rnd() * 0.01; if (g > pickGain) { pickGain = g; pick = v; } }
        row[n] = pick;
      }
      if (!allow(row)) continue;
      const g = gain(row);
      if (g > bestGain) { bestGain = g; best = { ...row }; }
    }
    if (!best || bestGain <= 0) {
      // a pair nothing allows: leave it (the caller lists what is left)
      const want = [...need][0];
      need.delete(want);
      continue;
    }
    rows.push(best);
    for (let i = 0; i < names.length; i++) for (let j = i + 1; j < names.length; j++) need.delete(`${i}=${best[names[i]]}|${j}=${best[names[j]]}`);
  }
  return rows;
}
function coerce(axes, name, text) {
  for (const v of axes[name]) if (String(v) === text) return v;
  return text;
}

const KIND_OF_VIEW = (v) => VIEWS[v].kind;

function fluidCells() {
  const cells = [];
  const add = (c, why) => cells.push({ engine: 'fluid', level: 0, motion: 'rest', print: 'jets', ...c, why });
  const rows = Object.keys(DEVICE_ROWS);

  // 1. all pairs of device row, level, view, motion, print
  const motionsFor = { jets: ['rest', 'drag', 'finger', 'finger-late', 'play1', 'play16', 'zoom', 'zoom-finger', 'slider', 'heat', 'level-down', 'level-auto', 'resize'], fluid: ['rest', 'drag', 'finger', 'paint', 'zoom', 'play1'], waves: ['rest', 'drag', 'finger', 'play1', 'zoom'] };
  const design = allPairs({
    device: rows,
    level: [0, 1, 2],
    view: Object.keys(VIEWS),
    motion: [...new Set(Object.values(motionsFor).flat())],
    print: ['jets', 'jets', 'fluid', 'waves'].filter((v, i, a) => a.indexOf(v) === i),
  }, {
    allow: (r) => motionsFor[r.print].includes(r.motion)
      && !(r.motion === 'slider' && KIND_OF_VIEW(r.view) === 'S')
      && !(r.print === 'waves' && r.motion === 'paint'),
  });
  for (const r of design) add(r, 'all pairs of device row, level, view, motion, print');
  return cells;
}

let CELLS = null;
/** Every cell, in a fixed order, each with its id and why it is there. */
export function allCells() {
  if (CELLS) return CELLS;
  const seen = new Map();
  for (const c of [...fluidCells()]) {
    const r = { ...c, id: idOf(c) };
    if (!seen.has(r.id)) seen.set(r.id, r);
  }
  CELLS = [...seen.values()];
  return CELLS;
}

/** The cells a command line names: `all`, an engine's name, a part of an id, or `/a regular expression/`. */
export function pickCells(spec = 'all', engine = null) {
  let list = allCells();
  if (engine) { const want = String(engine).split(','); list = list.filter((c) => want.includes(c.engine)); }
  if (!spec || spec === 'all') return list;
  const out = [];
  for (const part of String(spec).split(',').map((s) => s.trim()).filter(Boolean)) {
    const m = /^\/(.*)\/$/.exec(part);
    const some = m ? list.filter((c) => new RegExp(m[1]).test(c.id)) : list.filter((c) => c.id === part || c.id.includes(part));
    for (const c of some) if (!out.includes(c)) out.push(c);
  }
  return out;
}

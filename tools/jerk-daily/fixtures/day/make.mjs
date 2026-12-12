// Writes this folder's synthetic day for `run.mjs --dry-run --fixtures fixtures/day` and test/run.test.mjs:
//   raw-telemetry.json   the telemetry export's envelope ({exportedAt, total, filters, episodes}) with invented episodes
//   raw-notes.json       RawNote[] ({id, ts, pt, text}) with invented notes, in his dictation's manner
//   lab-m5.json          a lab result that reached its machine; lab-ipad.json one that did not (locked)
//
// Everything here is made up: no real note text, device ids, session ids, addresses or host names (the repository is
// public). Run again after changing it: node fixtures/day/make.mjs
//
// The day is Wed 9 Dec 2026, 03:00 to 03:00 Pacific, and it is built so each verdict shows up:
//   M5 Max laptop    green: no counted skips (skips just before a tab was hidden, and a page asleep, are reported
//                    apart); a ui note and a math note
//   M4 mini          gray: no telemetry and no lab result
//   M4 iPad Pro      amber: a few skips per 1000 frames; a jerk note and a visual note the instruments caught
//   Pixel 10 Pro XL  red: many skips per 1000 frames; a jerk note the instruments caught; ghosts on the evening's
//                    Jets while he drags (the ghosts column's red; the afternoon's severe chain sitting only played,
//                    nobody attended it, so its ghosts are not counted)
//   Pixel 9 Pro XL   red: few skips, but a jerk note the instruments missed (a blind spot)
// plus one device that is none of the five, rows before and after the day, a duplicated row, a note that is not
// about the page, and a sitting on the iPad on the old page (app 'cut', a build of its own), which is scored in a row of
// its own and never in the iPad's number. Every other episode is Orbiflow's (app 'orbiflow').
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { zonedMs, pacific } from '../../lib/day.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const TZ = 'America/Los_Angeles';
const DAY = '2026-12-09';
const NEXT = '2026-12-10';
const CONFIG = { day: { tz: TZ, startHour: 3 } };

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = mulberry32(20261209);
const between = (lo, hi) => lo + Math.floor(rand() * (hi - lo + 1));
const at = (date, h, m, s = 0) => zonedMs(date, h, m, TZ) + s * 1000;

const DEV = {
  m5: { label: 'macOS 26 · Chrome 158 · M5 Max', id: 'syn-dev-m5', cls: 'desktop_high', vp: '1512x945', dpr: 2, os: 'macOS 26', browser: 'Chrome 158', hz: 120 },
  ipad: { label: 'iPad · Safari 27.2 · GPU', id: 'syn-dev-ipad', cls: 'tablet_high', vp: '1376x900', dpr: 2, os: 'iPadOS 27', browser: 'Safari 27.2', hz: 120 },
  pixel10: { label: 'Pixel 10 Pro XL · Chrome 158 · PowerVR D-Series DXT-48-1536', id: 'syn-dev-p10', cls: 'mobile_mid', vp: '443x771', dpr: 2.44, os: 'Android 17', browser: 'Chrome 158', hz: 120 },
  pixel9: { label: 'Pixel 9 Pro XL · Chrome 158 · Mali-G715', id: 'syn-dev-p9', cls: 'mobile_mid', vp: '448x875', dpr: 2.25, os: 'Android 17', browser: 'Chrome 158', hz: 60 },
  other: { label: 'Windows 11 · Chrome 158 · GPU', id: 'syn-dev-win', cls: 'desktop_high', vp: '1600x900', dpr: 1.25, os: 'Windows 11', browser: 'Chrome 158', hz: 60 },
};
const BUILD_MORNING = 'c0ffee1';
const BUILD_AFTERNOON = 'd00dad2';
const BUILD_OLD_PAGE = 'abad1de';

let sessionCount = 0;
// The page's ghost meter counts from its last reset, so each session's top line carries a running count (DESIGN-v3
// §7: lib/notes.mjs withGhosts differences it). A severe sitting adds a quarter of its frames, a sitting with a
// ghostShare that share, any other none. Drawn without rand(), so every other value of the day stays as it was.
const ghostsBySession = new Map();
function faceOf(e, frames, skips, pops) {
  const n = (ghostsBySession.get(e.session) ?? 0) + (e.ghostGrade === 'severe' ? Math.round(frames / 4) : Math.round(frames * (e.ghostShare ?? 0)));
  ghostsBySession.set(e.session, n);
  const parts = [`60 fps`, `${e.dev.hz} Hz`, `${skips} skips`, `${pops} pops`, e.fid ?? 'sharp'];
  if (n > 0) parts.push(`${n} ghosts`);
  return [...parts, 'HQ'].join(' · ');
}
function row(e) {
  const frames = e.frames;
  const skips = e.skips ?? 0;
  const by = e.by ?? 'handover';
  const cpu = by === 'handover' ? Math.ceil(skips / 2) : 0;
  const durationMs = Math.round((frames / 60) * 1000);
  const out = {
    id: e.id, ts: e.ts, durationMs,
    deviceLabel: e.dev.label, deviceId: e.dev.id, vp: e.dev.vp, host: 'github-pages', app: e.app ?? 'orbiflow',
    buildId: e.build ?? (e.ts < at(DAY, 15, 0) ? BUILD_MORNING : BUILD_AFTERNOON),
    sig: e.sig, print: e.print, chart: e.chart, zoom: e.zoom ?? 1, mode: 'pan',
    primaryAction: e.act, actions: e.act ? [e.act] : [],
    frames, skips, pops: e.popKinds?.length ?? 0,
    popEvents: (e.popKinds ?? []).map((kind, i) => ({ tRelMs: 900 + 1100 * i, kind, score: 0.34 })),
    anomalies: (e.anomalies ?? []).map((kind, i) => ({ tRelMs: 1500 + 800 * i, kind, severity: 'medium' })),
    by, hz: e.dev.hz, drawHz: 60,
    skipBreakdown: { cpuJs: cpu, shaderCompile: 0, fboAlloc: 0, gpuBackpressure: skips - cpu, inputCadence: 0, displayExternal: 0 },
    causes: skips ? { [by === 'shown' ? 'shown-held' : 'handover']: skips } : {},
    handoverMaxMs: skips ? 18 + between(0, 20) : between(1, 6), maxDelayMs: skips ? 30 + between(0, 40) : 17,
    fidGrade: e.fid ?? 'sharp', ghostMax: e.ghostGrade === 'severe' ? 1.4 : 0.2, ghostGrade: e.ghostGrade ?? 'none',
    markFace: faceOf(e, frames, skips, e.popKinds?.length ?? 0),
    reason: e.reason ?? 'burst', ui: { focused: e.focused ?? true },
    urlHash: `k=${encSig(e.sig)}&print=${e.print}&z=${(e.zoom ?? 1).toFixed(3)}`,
    sessionId: `syn-session-${e.session}`,
  };
  // Skips listed in the last second before the page was hidden: the switch away, reported apart.
  if (e.tailSkips) out.skipEvents = Array.from({ length: skips }, (_, i) => ({ tRelMs: durationMs - 700 + 50 * i, kinds: ['late'] }));
  return out;
}
// The page writes ∞ as i in its address (k=24i).
const encSig = s => String(s).replace(/∞/g, 'i').replace(/×/g, 'x');

const rows = [];
// One sitting: n episodes about 50 s apart from date h:m, each drawn by pick(i) -> fields.
function sitting(dev, date, h, m, n, view, pick) {
  const session = ++sessionCount;
  let ts = at(date, h, m, between(0, 20));
  for (let i = 0; i < n; i++) {
    rows.push({ dev, ts, session, frames: between(560, 820), ...view, ...pick(i, ts) });
    ts += between(40, 60) * 1000;
  }
}
const views = {
  clocks238: { sig: '*238', print: 'clocks', chart: 'disc', act: 'play' },
  jets3333: { sig: '3333', print: 'jets', chart: 'disc', act: 'drag' },
  geo238: { sig: '*238', print: 'geodesics', chart: 'disc', act: 'drag' },
  jets42: { sig: '4*2', print: 'jets', chart: 'plane', act: 'zoom-pinch' },
  pebbles24: { sig: '24∞', print: 'pebbles', chart: 'uhp', act: 'play' },
  globe532: { sig: '532', print: 'jets', chart: 'globe', act: 'play' },
  chain22: { sig: '22∞', print: 'chain', chart: 'disc', act: 'play' },
};

// M5 Max laptop: smooth all day. Not counted: skips in the last second before a tab was hidden, a page asleep.
sitting(DEV.m5, DAY, 8, 41, 14, views.clocks238, i => (i >= 7 ? { ...views.jets3333 } : {}));
sitting(DEV.m5, DAY, 9, 20, 2, views.jets3333, () => ({ skips: between(4, 9), tailSkips: true, reason: 'hidden', focused: false }));
sitting(DEV.m5, DAY, 9, 40, 1, views.clocks238, () => ({ skips: 1, reason: 'idle-sleep', focused: false }));
sitting(DEV.m5, DAY, 17, 20, 12, views.geo238, () => ({}));
sitting(DEV.m5, NEXT, 2, 12, 6, views.clocks238, () => ({}));
// M4 iPad Pro: stutters while dragging the Jets from 10:07, a pop when pinching around 11:39.
sitting(DEV.ipad, DAY, 10, 4, 12, views.jets3333, (i, ts) => ({ skips: ts > at(DAY, 10, 7) ? between(4, 10) : between(0, 1) }));
sitting(DEV.ipad, DAY, 11, 32, 10, views.jets42, (i, ts) => (ts > at(DAY, 11, 37) && ts < at(DAY, 11, 41)
  ? { skips: 1, popKinds: ['zoom-sharpen-pop', 'visual-jump'], fid: 'soft' }
  : { skips: between(0, 1) }));
sitting(DEV.ipad, DAY, 20, 0, 12, views.pebbles24, () => ({ skips: rand() < 0.35 ? 2 : 0 }));
// Another app on the same telemetry service: reported apart.
sitting(DEV.ipad, DAY, 20, 30, 1, views.jets42, () => ({ skips: 3, app: 'simple' }));
// Pixel 9 Pro XL: nothing measured while he found it jerky at 13:25 (the instruments miss it).
sitting(DEV.pixel9, DAY, 13, 14, 12, views.globe532, () => ({ skips: 0 }));
sitting(DEV.pixel9, DAY, 18, 0, 10, views.chain22, () => ({ skips: rand() < 0.5 ? between(1, 3) : 0, by: 'shown' }));
// Pixel 10 Pro XL: choppy on 22∞ chain, and on the Jets in the evening.
sitting(DEV.pixel10, DAY, 14, 50, 14, views.chain22, () => ({ skips: between(10, 25), by: 'shown', ghostGrade: 'severe' }));
sitting(DEV.pixel10, DAY, 21, 0, 10, views.jets3333, () => ({ skips: between(5, 15), by: 'shown', fid: 'blurry', anomalies: ['center-pixelated'], ghostShare: 0.06 }));
// A device that is none of the five.
sitting(DEV.other, DAY, 12, 0, 4, views.jets42, () => ({ skips: between(0, 4) }));
// Outside the day: before 03:00 on the 9th, after 03:00 on the 10th.
sitting(DEV.m5, DAY, 2, 30, 1, views.clocks238, () => ({}));
sitting(DEV.pixel9, NEXT, 3, 30, 1, views.globe532, () => ({}));

rows.sort((a, b) => a.ts - b.ts);
const episodes = rows.map((e, i) => row({ ...e, id: 900001 + i }));
episodes.push({ ...episodes.find(e => e.deviceId === DEV.ipad.id && e.skips > 2) });   // the export can repeat a row
// The old page, still open on the iPad in the afternoon: drawn with a generator of its own and made last, so every row
// above keeps the numbers it had before the old page was added (ids from 900201).
{
  const own = mulberry32(20261216);
  const pick = (lo, hi) => lo + Math.floor(own() * (hi - lo + 1));
  let ts = at(DAY, 16, 10, pick(0, 20));
  for (let i = 0; i < 6; i++) {
    episodes.push(row({ dev: DEV.ipad, ts, session: 900, frames: pick(560, 820), ...views.jets3333, skips: pick(2, 5), app: 'cut',
      build: BUILD_OLD_PAGE, id: 900201 + i }));
    ts += pick(40, 60) * 1000;
  }
}

const filters = { window: 'all', device: null, host: 'all', app: 'all', sig: null, print: null, chart: null, action: null,
  buildId: null, hz: null, onlySkips: false, bucketFrom: null, bucketTo: null, session: null };
const envelope = `{"exportedAt":${at(NEXT, 4, 5)},"total":${episodes.length},"filters":${JSON.stringify(filters)},"episodes":[\n`
  + episodes.map(e => JSON.stringify(e)).join(',\n') + '\n]}\n';
writeFileSync(join(HERE, 'raw-telemetry.json'), envelope);

const notes = [
  [DAY, 2, 40, 'Fenchel Nielsen on the laptop, a test before the day starts, this one belongs to the day before.'],
  [DAY, 8, 52, "Fenchel Nielsen on the laptop. The little round button in the corner of the picture doesn't say what it does, it should have a gray label that explains it."],
  [DAY, 10, 14, 'On the iPad the jets on three three three three stutter when I drag, it catches every second or so, not smooth.'],
  [DAY, 11, 40, 'Finchel Nielsen on the iPad, when I pinch to zoom the plane picture it pops, it gets sharper all of a sudden for one frame.'],
  [DAY, 13, 25, "Pixel nine, the globe for five three two is jerky while it plays, it doesn't look smooth at all."],
  [DAY, 15, 2, "Fenchel Nielsen on the Pixel ten skips a lot on twenty two infinity with the chain print, it's choppy."],
  [DAY, 17, 30, 'The geodesics near the corner of star two three eight look wrong, they should come back symmetric after they hit the mirror.'],
  [DAY, 19, 45, 'Remember to order more coffee filters and call the garage about the tires tomorrow morning.'],
  [DAY, 21, 10, 'Finchel Nielsen, it would be nice to have a button that saves the current view as a picture so I can send it.'],
  [NEXT, 2, 20, 'Late on the laptop the clocks print looks really nice and smooth tonight.'],
  [NEXT, 3, 20, 'Fenchel Nielsen, the next morning already, this one belongs to the next day.'],
].map(([date, h, m, text], i) => {
  const ts = at(date, h, m, 12);
  return { id: `syn-note-${String(i + 1).padStart(2, '0')}`, ts, pt: pacific(ts, CONFIG), text };
});
writeFileSync(join(HERE, 'raw-notes.json'), `[\n${notes.map(n => JSON.stringify(n)).join(',\n')}\n]\n`);

const labM5 = {
  target: 'm5', machine: 'M5 (fixture)', ranAt: new Date(at(NEXT, 4, 40)).toISOString(), build: BUILD_AFTERNOON,
  reached: true, why: null,
  scenarios: [
    { id: 'jets-3333-drag', view: '3333 · jets · disc', act: 'drag', frames: 600, skips: 0, costP50Ms: 3.8, costP95Ms: 6.9, pops: 0, errors: [], note: 'stepped frames, headless' },
    { id: 'clocks-238-play', view: '*238 · clocks · disc', act: 'play', frames: 600, skips: 0, costP50Ms: 5.2, costP95Ms: 9.4, pops: 0, errors: [], note: '' },
    { id: 'chain-22inf-play', view: '22∞ · chain · disc', act: 'play', frames: 600, skips: 1, costP50Ms: 7.7, costP95Ms: 17.1, pops: 0, errors: [], note: 'one frame over budget at the first resize' },
  ],
};
const labIpad = { target: 'ipad', machine: 'M5 (fixture)', ranAt: new Date(at(NEXT, 4, 41)).toISOString(), build: null, reached: false, why: 'locked', scenarios: [] };
writeFileSync(join(HERE, 'lab-m5.json'), `${JSON.stringify(labM5, null, 1)}\n`);
writeFileSync(join(HERE, 'lab-ipad.json'), `${JSON.stringify(labIpad, null, 1)}\n`);

const per = {};
for (const e of episodes) {
  const k = Object.keys(DEV).find(d => DEV[d].id === e.deviceId);
  const p = (per[k] ??= { episodes: 0, frames: 0, skips: 0 });
  p.episodes++; p.frames += e.frames; p.skips += e.skips;
}
for (const [k, p] of Object.entries(per)) p.per1k = Math.round((10000 * p.skips) / p.frames) / 10;
console.log(`${episodes.length} episodes, ${notes.length} notes`, JSON.stringify(per));

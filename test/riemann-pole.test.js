import { test } from 'node:test';
import assert from 'node:assert/strict';
import { poleRegion, poleContrast, createRiemannPoleMeter } from '../src/riemann-pole-meter.js';
import { readRiemannPole, recordedRiemannPole, riemannPoleGap } from '../src/riemann-pole.js';
import { createSkipLogger, summarizeSkipReports } from '../src/skip-log.js';
import { compactReportForStorage } from '../src/skip-log-format.js';
import { recordingResult } from '../tools/repro-episode.mjs';

const g = { chart: 'riemann', subtype: 'wallpaper', W: 400, H: 400, cx: 200, cy: 200,
  Rpx: 200, riemannView: [1,0,0, 0,-1,0, 0,0,-1] };
const value = { v: 1, probes: 3, holes: 2, radius: 10, inner: 1, outer: 230 };
const view = { sig: '**', kind: 'E', print: 'jets', chart: 'riemann', mode: 'pan' };

function crop(hole, blank = false) {
  const pixels = new Uint8ClampedArray(4096);
  for (let i = 0; i < 1024; i++) {
    const d = Math.hypot(i % 32 - 15.5, (i >> 5) - 15.5);
    const v = (hole && d < 6) || blank ? 0 : (i % 2) * 210;
    pixels.set([v, 0, 0, 255], i * 4);
  }
  return pixels;
}

test('center infinity only on visible wallpaper, including a zoom with a cropped reference ring', () => {
  assert.deepEqual(poleRegion(g), { x: 200, y: 200, radius: 10, W: 400, H: 400 });
  for (const patch of [{ chart:'proj' }, { subtype:'rosette' }, { subtype:'frieze' },
    { riemannView:[1,0,0, 0,1,0, 0,0,1] }, { Rpx:30 }, { cx:450 }]) {
    assert.equal(poleRegion({ ...g, ...patch }), null);
  }
  const r = poleRegion({ ...g, cx: 2, cy: 395 });
  assert.equal(r.radius, 10);
  assert.equal(poleContrast(crop(true), r).hole, true);
  const averaged = crop(false);
  for (let i = 0; i < 1024; i++) {
    if (Math.hypot(i % 32 - 15.5, (i >> 5) - 15.5) < 6) averaged[i * 4] = 105;
  }
  assert.deepEqual(poleContrast(averaged), { inner: 0, outer: 210, hole: false });
  const sparse = crop(true, true);
  sparse[4 * (16 * 32 + 29)] = 200;
  assert.deepEqual(poleContrast(sparse), { inner: 0, outer: 200, hole: false });
  assert.equal(poleContrast(crop(false)).hole, false);
  assert.equal(poleContrast(crop(true, true)).hole, false);
  assert.equal(poleContrast(new Uint8Array(4096)), null);
});

test('two separate flat centers or one known finite patch qualify, late pixels cannot enter a later visit', () => {
  const meter = createRiemannPoleMeter(), sent = [];
  const frame = (t, limited) => meter.frame({ t, geom: () => g, limited,
    canvas: { width: 400, height: 400, parentElement: { querySelector: () => null } },
    looker: { look(paint, receive) { sent.push(receive); } } });
  frame(0); frame(150); frame(540); frame(1020);
  assert.equal(sent.length, 2);
  sent[0](crop(true));
  assert.equal(riemannPoleGap(meter.snapshot()), false);
  sent[1](crop(true));
  assert.ok(riemannPoleGap(meter.snapshot()));
  frame(1600);
  meter.reset();
  sent[2](crop(true));
  assert.equal(meter.snapshot(), null);
  frame(1610, true);
  sent[3](crop(false));
  assert.equal(meter.snapshot().finite, 1);
  assert.ok(riemannPoleGap(meter.snapshot()));
});

test('validate actual visible Pattern readings, keep unknown distinct from a clean observation and replay', () => {
  const full = { ...view, frames: 0, diagnostics: { visiblePanes: 'both', riemannPole: value } };
  assert.deepEqual(recordedRiemannPole(full), value);
  for (const patch of [{v:0}, {probes:0}, {holes:4}, {outer:256}, {inner:-1}, {radius:2}, {finite:0}, {finite:4}]) {
    assert.equal(readRiemannPole({ ...value, ...patch }), null);
  }
  assert.equal(recordedRiemannPole({ ...view, frames:0, riemannPole:{...value, finite:1}, visiblePanes:'pattern' }), null);
  for (const patch of [{chart:'ring'}, {frames:null}, {diagnostics:{visiblePanes:'surface', riemannPole:value}}]) {
    assert.equal(recordedRiemannPole({...full,...patch}), null);
  }
  const replay = { frames: 0, riemannPole: value };
  const output = recordingResult(view, { original: replay, replay });
  assert.equal(output.original.riemannPole, undefined);
  assert.deepEqual(output.replay.riemannPole, value);
});

test('leaving a still guest-free pattern preserves coverage in both history formats and clears the next view', () => {
  let current = view, reading;
  const log = createSkipLogger({ getView: () => current, getVisiblePanes: () => 'pattern',
    storage: null, attachLifecycle:false, search:'?skiplog=off', getSync:() => ({ frames:0, skips:0 }),
    riemannPole: { snapshot: () => reading, reset: () => { reading = null; } } });
  try {
    log.onViewChange('init');
    reading = value;
    current = { ...view, chart:'plane' };
    log.onViewChange('chart');
    const ep = log.list().at(-1);
    assert.equal(reading, null);
    for (const r of [ep, compactReportForStorage(compactReportForStorage(ep))]) {
      assert.deepEqual(recordedRiemannPole(r), value);
      assert.equal(summarizeSkipReports([r]).byView.length, 1);
    }
    assert.equal(log.flush('marker').diagnostics.riemannPole, undefined);
  } finally { log.close(); }
});

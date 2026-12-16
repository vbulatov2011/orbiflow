// A dark area, a blank screen and a camera turn are different questions.
// Test explicit and missing samples, real motion and comparison settings.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadConfig } from '../lib/day.mjs';
import { slim } from '../lib/telemetry.mjs';
import { classify, joinNotes } from '../lib/notes.mjs';
import { returnMeasurement } from '../lib/return-reading.mjs';
import { reportCoverage } from '../lib/report-coverage.mjs';
import { observations } from '../lib/verdicts.mjs';
import { visualAlerts } from '../lib/visual-alerts.mjs';
import { groundReading } from '../lib/jets-background.mjs';

const config = loadConfig(undefined, null);
const ts = Date.parse('2026-12-15T06:41:56Z');
const text = 'Feedback for Orbiflow. This jet looks weird. Things never turn exactly black. Maybe solver problems.';
const summary = { blackFrac: 0, lumaMean: 0.275, lumaStd: 0.193 };
const raw = { id: 18968, ts: ts - 2439, durationMs: 9166, frames: 542, primaryAction: 'wheel', focused: true,
  app: 'orbiflow', host: 'github-pages', sig: '336', print: 'jets', chart: 'disc', zoom: 0.9,
  deviceLabel: 'macOS 26 · Chrome 159 · M5 Max', dpr: 2, vp: '1841x1474', jetsLook: 'glow',
  buildId: 'e887fc9', urlHash: 'k=336&print=jets&visc=1&tc=c6.2.2', ui: { theme: 'dark' },
  blankFramesMode: 'window-delta', blankFrames: 0, blankProbes: 76, fidelity: summary };
const scene = (patch = {}) => ({ ...slim({ ...raw, ...patch }, config), attended: true });
const note = e => joinNotes([{ id: 'n-1214-224156', ts, text }], [e], config)[0];

test('a pinned quick turn identifies its wheel episode and retains pre-bloom contrast counts', () => {
  const url = 'k=3333&p=01a.a23&c=2.63392_0_0&print=jets&v=1_-1.0500363749_1.2537067821_1.402609975';
  const words = 'I just rotated it quickly in https://spacesheep.dev/@yaroslavvb/orbiflow#k=3333&p=01a.a23&c=2.63392_0_0&print=jets&v=1_-1.0500363749_1.2537067821_1.402609975 And I get this weird-looking low contrast instead of black. Can you troubleshoot this?';
  const n = { ts, source: 'typed', id: 'n-1214-224156-1', text: words, reportKind: 'visual', pin: { id: raw.id, build: raw.buildId } };
  const report = e => joinNotes([n], [e], config)[0];
  const ground = { bursts: 4, raised: 3, moving: 2, raisedMoving: 2, peak: 27 };
  const motion = { v: 1, solver: 'hyperbolic', frames: 322, wallMs: 5350, clockFrames: 321, clockMs: 5350,
    simMs: 5350, steps: 321, childFrames: 0, childClockMs: 0, childSimMs: 0, childSteps: 0,
    fixedFrames: 192, pairs: 3, unmatchedPairs: 0, observedMs: 300, travelPx: 3, patches: 46 };
  const visit = { sig: '3333', host: 'spacesheep', framed: true, focused: false, zoom: 1, urlHash: url,
    durationMs: 5364, ts: ts + 4041, frames: 322, reason: 'idle', skips: 0, pops: 0, actions: ['wheel'] };
  const e = scene({ ...visit, jetMotion: { ...motion, ground } });
  assert.deepEqual(slim(e, config).jetMotion.ground, ground);
  const original = report(scene(visit));
  assert.equal(original.episodeId, raw.id);
  assert.equal(original.caught, 'no');
  assert.match(original.why, /mean luma/);
  const joined = report(e);
  assert.equal(joined.hints.act, 'wheel');
  assert.equal(joined.caught, 'partly');
  const day = '2026-12-14';
  const [coverage] = reportCoverage(day, [joined], [e], { rows: [] }, config).rows;
  assert.equal(coverage.episodeId, e.id);
  assert.ok(coverage.checks.some(check => check.detail?.includes('3/4 bursts')));
  // Contrast isn't a pop meter. A separately mentioned pop during this
  // wheel pan must retain the verified gesture when computing agreement.
  const [also] = joinNotes([{ ...n, text: words + ' I saw pops.' }], [e], config);
  assert.equal(observations(day, [also], [e], config).find(r => r.meter === 'pops')?.episodeId, e.id);
  assert.equal(reportCoverage(day, [{ ...joined, pin: null }], [e], { rows: [] }, config).rows[0].episodeId, undefined);
  assert.match(joined.why, /3\/4 bursts.*2\/2 with camera motion.*1\/2 without camera motion/);
  const alerts = visualAlerts('2026-12-14', [e], config);
  assert.equal(alerts.flagged, 1);
  assert.match(alerts.groups[0].label, /Brighter ground/);
  assert.match(alerts.groups[0].rows[0].detail, /Dense dye/);
  const later = { ...e, id: raw.id + 1 };
  assert.match(returnMeasurement(original, scene(visit), [later], null).detail, /peak 15th-percentile luma 27/);
  const burstOnly = { ...later, jetsBackground: undefined };
  assert.equal(returnMeasurement(original, scene(visit), [burstOnly], null).episodeId, later.id);
  for (const patch of [{ chart: 'plane' }, { jetMotion: undefined }, { acts: ['tc'] }])
    assert.equal(returnMeasurement(original, scene(visit), [{ ...burstOnly, ...patch }], null).episodeId, null);
  for (const patch of [{ jetsLook: 'fill' }, { chart: 'klein' }, { print: 'fluid' }, { mode: 'surface' },
    { jetsBackground: { ...e.jetsBackground, theme: 'light' } }, { acts: ['theme'] }])
    assert.equal(groundReading({ ...e, ...patch }), undefined);
  for (const patch of [{ url: url.replace('v=1', 'v=2') }, { jetsZoomChanged: true }, { wheelTiming: [{ route: 'zoom' }] }])
    assert.equal(report({ ...e, ...patch }).episodeId, undefined);
});

test('a reported failure to turn black leaves room for a separately named gesture', () => {
  const c = classify(text);
  assert.equal(c.category, 'visual');
  assert.ok(c.symptoms.includes('jets-background'));
  assert.equal(c.actHint, null);
  assert.equal(classify(text + ' When I drag.').actHint, 'drag');
  assert.equal(classify(text + ' When I use the wheel.').actHint, 'wheel');
  assert.equal(classify(text + ' When I rotate.').actHint, 'rotate');
  assert.ok(classify('Jets background is not pure black.').symptoms.includes('jets-background'));
  for (const other of ['Jets turned into a black screen.', 'In Jets I want a black background.',
    'The handle never turns black.', 'I turn the Jets around and see a black screen.', 'The Jets background is black.'])
    assert.ok(!classify(other).symptoms.includes('jets-background'), other);
});

test('require fresh spatial evidence and preserve a measured zero without exporting private fields', () => {
  const expected = { ...summary, theme: 'dark' };
  assert.deepEqual(scene({ fidelity: { ...summary, extra: 'private' } }).jetsBackground, expected);
  assert.deepEqual(slim(scene(), config).jetsBackground, expected);
  assert.match(note(scene()).why, /last scene sample/);
  assert.deepEqual(scene({ imageSource: 'gpu' }).jetsBackground, expected);
  assert.deepEqual(scene({ fidelity: undefined, ...summary, ui: null, diagnostics: { ui: raw.ui } }).jetsBackground, expected);
  for (const patch of [{ print: 'clocks' }, { blankProbes: 0 }, { blankProbes: null },
    { blankFramesMode: 'lifetime' }, { ui: null }, { ui: { theme: 'unknown' } },
    { fidelity: { ...summary, lumaMean: 0, lumaStd: 0 } },
    ...[null, undefined, '0', Infinity, -1, 1.01].map(blackFrac => ({ fidelity: { ...summary, blackFrac } }))])
    assert.equal(scene(patch).jetsBackground, undefined, JSON.stringify(patch));
});

test('completed image samples survive compact, full and cached reads independently of blank checks', () => {
  const zero = { lumaMean: 0, lumaStd: 0, blackFrac: 0 };
  for (const print of ['jets', 'fluid']) {
    for (const imageSource of ['gpu', 'canvas']) {
      const reading = { ...zero, imageSamples: 3, imageSource };
      const cases = [
        { ...reading, fidelity: undefined, blankFramesMode: undefined, blankProbes: undefined },
        { fidelity: { ...reading, extra: 'private' }, blankProbes: 0 },
        { fidelity: zero, imageSamples: 3, imageSource, blankFramesMode: 'lifetime' },
      ];
      for (const fields of cases) {
        const e = scene({ print, ...fields });
        assert.deepEqual(e.jetsBackground, { theme: 'dark', ...reading });
        assert.deepEqual(slim(e, config).jetsBackground, e.jetsBackground);
        assert.ok(!('imageSamples' in e) && !('imageSource' in e));
      }
    }
  }
  const gpu = scene({ imageSamples: 3, imageSource: 'gpu', blankProbes: 0 });
  const n = note(gpu);
  assert.match(n.why, /last of 3 image samples \(GPU\).*mean luma 0\.275/);
  const later = scene({ id: 18969, fidelity: { ...summary, imageSamples: 1, imageSource: 'canvas' } });
  assert.match(returnMeasurement(n, gpu, [later], null).detail, /1 image sample \(canvas\)/);
});

test('missing image samples cannot be inferred from blank checks when the image count is explicit', () => {
  for (const imageSamples of [0, -1, 0.5, 10_000_001, Infinity, '2', true, null]) {
    assert.equal(scene({ imageSamples }).jetsBackground, undefined);
    assert.equal(scene({ fidelity: { ...summary, imageSamples } }).jetsBackground, undefined);
  }
  assert.equal(scene({ imageSamples: 1, fidelity: {} }).jetsBackground, undefined);
  const e = scene({ imageSamples: 10_000_000, imageSource: 'private' });
  assert.deepEqual(e.jetsBackground, { theme: 'dark', ...summary, imageSamples: 10_000_000 });
  assert.deepEqual(slim(e, config).jetsBackground, e.jetsBackground);
  assert.doesNotMatch(note(e).why, /private/);
});

test('nominal load and unrelated visual anomalies cannot answer a background report', () => {
  const e = { ...scene(), loadContext: { v: 1, cpuStatus: 'observed', cpuPeak: 'nominal' },
    anom: ['moderate-ghosting', 'blank-screen', 'visual-jump'], ghostFrames: 45, pops: 5 };
  const n = note(e);
  assert.equal(n.caught, 'no');
  assert.match(n.why, /18968.*dark theme.*mean luma 0.275.*near-black area 0%.*cannot identify exact black/);
  const [row] = reportCoverage('2026-12-14', [n], [e], { rows: [] }, config).rows;
  assert.equal(row.episodeId, 18968);
  assert.equal(row.cpuPeak, 'nominal');
  assert.equal(row.reported, false);
  assert.match(row.checks[0].detail, /0% \(rounded\)/);
  for (const change of [{ hidden: true }, { focused: false }, { surfaceMixed: true },
    { jetsBackground: undefined }, { acts: ['tc'] }, { mode: 'surface' }, { ts: ts - 31000 }])
    assert.doesNotMatch(note({ ...e, ...change }).why, /mean luma/);
});

test('later visits require the selected assignment, look, scale and theme', () => {
  const a = scene(), n = note(a);
  const b = { ...a, id: 18969, jetsBackground: { ...a.jetsBackground, blackFrac: 0.042 } };
  const read = patch => returnMeasurement(n, a, [{ ...b, ...patch }], null);
  assert.match(read({}).detail, /4.2%/);
  for (const patch of [{ print: 'fluid' }, { jetsLook: 'fill' }, { url: 'k=336&print=jets' },
    { zoom: 1 }, { jetsZoomChanged: true }, { acts: ['theme'] }, { hidden: true },
    { jetsBackground: { ...b.jetsBackground, theme: 'light' } }])
    assert.equal(read(patch).episodeId, null, JSON.stringify(patch));
});

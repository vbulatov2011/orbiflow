import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { slim } from '../lib/telemetry.mjs';
import { gestureOf, returnMeasurement } from '../lib/return-reading.mjs';

const config = JSON.parse(readFileSync(new URL('../config.json', import.meta.url)));
const original = { print: 'jets', zoom: 1.216, chart: 'globe', jetsLook: 'glow' };
const row = (data, i) => ({ ...original, build: 'abc1234', frames: 120, id: i + 1, attended: true, ...data });
const check = (symptoms, visits, gesture, source = original) =>
  returnMeasurement({ category: 'visual', symptoms }, source, visits.map(row), gesture);

test('a mouse complaint distinguishes dispatch, changed-frame submission and no new movement', () => {
  const n = { category: 'jerk', hints: { act: 'pointer' }, text: 'The mouse is slow', symptoms: ['slow', 'missed-by-meter'] };
  const origin = { act: 'drag' };
  const read = (...visits) => returnMeasurement(n, origin, visits.map(row), gestureOf(n, origin));
  const receipt = { act: 'drag', dragResponseOnlyMs: { mouse: 90 }, dragResponseOnlyDispatchMs: { mouse: 13 } };
  const drag = { act: 'drag', dragInputs: ['mouse'], dragSubmitMs: { mouse: 42 }, dragDispatchMs: { mouse: 9 } };
  const measured = read(receipt, drag);
  assert.equal(measured.episodeId, 2);
  assert.match(measured.detail, /42 ms.*9 ms to dispatch, 33 ms after dispatch.*Display time unknown/);
  assert.equal(measured.responseOnly.dispatchMs, 13);
  assert.equal(measured.responseOnly.episodeId, 1);
  assert.equal(read(receipt).episodeId, null);
  assert.equal(read(receipt, { ...receipt, dragResponseOnlyMs: { mouse: 95 },
    dragResponseOnlyDispatchMs: undefined }).responseOnly.dispatchMs, undefined);
  assert.ok(!measured.also.some(m => m.label.includes('counter')));
});

test('a drag that jitters keeps its later response even without a matching movement', () => {
  for (const input of ['mouse', 'touch', 'pen']) {
    const n = { category: 'jerk', hints: { act: 'drag' }, text: 'Dragging jitters.', symptoms: ['jitter'] };
    const origin = { act: 'drag', dragInputs: [input] };
    const gesture = gestureOf(n, origin);
    const read = (...visits) => {
      const first = returnMeasurement(n, origin, visits.map(row), gesture);
      return [first, ...(first.also ?? [])].find(m => m.label === input + ' drag timing');
    };
    const receipt = { act: 'drag', dragResponseOnlyMs: { [input]: 90 }, dragResponseOnlyDispatchMs: { [input]: 13 },
      loadContext: { v: 1, cpuStatus: 'observed', cpuPeak: 'serious' } };
    assert.equal(gesture.matches(receipt), false);
    const wait = read({ act: 'play' }, receipt, { ...receipt, dragResponseOnlyMs: { [input]: 24 } });
    assert.equal(wait.episodeId, null);
    assert.equal(wait.detail, undefined);
    assert.deepEqual(wait.responseOnly, { episodeId: 2, build: 'abc1234', input, ms: 90, dispatchMs: 13, load: 'pressure' });
    // An already measured response can be sealed before the sync
    // counter advances. Nothing else in that window proves a drag.
    const early = read({ ...receipt, frames: 0, dragInputs: [input], dragSubmitMs: { [input]: 64 } });
    assert.equal(early.responseOnly.ms, 90);
    assert.equal(early.episodeId, null);
    for (const patch of [{ hidden: true }, { frames: -1 }, { frames: null }, { attended: false }, { visiblePanes: 'surface' },
      { dragResponseOnlyMs: { [input === 'mouse' ? 'touch' : 'mouse']: 90 } }])
      assert.equal(read({ ...receipt, ...patch }), undefined);
  }
});

test('a reported missed jerk checks the skip counter even without the word skip', () => {
  const visit = { act: 'drag', skipMeter: { mode: 'on', writes: 1, maxWaitMs: 39, account: 8, canvas: 8 } };
  for (const symptom of ['jerk', 'stutter', 'jitter', 'choppy', 'hitch', 'pause']) {
    for (const miss of ['missed-by-meter', 'meter-missed-some']) {
      const m = check([symptom, miss], [visit]);
      assert.equal(m.label, 'visible skip counter');
      assert.match(m.detail, /canvas 8.*completed wait 39 ms.*does not establish display time/);
    }
  }
  for (const mode of ['off', 'hidden', 'fullscreen', 'unavailable', 'on']) {
    const state = { ...visit, skipMeter: { mode, account: 8, writes: 1, maxWaitMs: 35 } };
    const m = check(['jerk', 'missed-by-meter'], [state]);
    assert.equal(m.episodeId, null);
    const context = m.also.find(a => a.label === 'skip counter state at flush');
    assert.equal(context.episodeId, 1);
    assert.match(context.detail, /completed wait 35 ms.*Display time unknown/);
  }
  for (const symptoms of [['jerk'], ['slow', 'missed-by-meter'], ['simulation-speed', 'jerk', 'missed-by-meter']]) {
    const m = check(symptoms, [visit]);
    assert.ok(![m, ...(m.also ?? [])].some(a => a.label.includes('counter')));
  }
});

test('drift readings keep the named input, sample count and matching alert through mixed gestures', () => {
  const wheel = { source: 'wheel', driftPx: 5, dxPx: -3, dyPx: 4 };
  const panDrift = { samples: 14, wheelSamples: 6, flagged: 1, maxErrorPx: 99 };
  const compare = (visits, text = 'Scrolling quickly I see obvious drift.') => {
    const n = { category: 'visual', text, symptoms: ['drift'], hints: { act: 'scroll' } };
    const first = { act: 'wheel' };
    return returnMeasurement(n, first, visits.map(row), gestureOf(n, first));
  };
  const quiet = { act: 'wheel', panDrift: { ...panDrift, flagged: 0 } };
  assert.match(compare([quiet]).detail, /6 measured wheel steps without an alert$/);
  for (const visit of [{ panDrift }, { panDriftEvents: [{ ...wheel, source: 'drag' }] },
    { anom: ['pan-drift'] }, { panDrift: { samples: 0, skipped: 9 } }, { ...quiet, hidden: true }])
    assert.equal(compare([visit]).episodeId, null);
  const measured = { act: 'drag', acts: ['wheel'], panDrift, panDriftEvents: [wheel] };
  const r = compare([quiet, measured]);
  assert.equal(r.episodeId, 2);
  assert.match(r.detail, /wheel anchor error 5 CSS px \(dx -3, dy 4\)/);
  assert.doesNotMatch(r.detail, /99/);
  assert.equal(compare([measured], 'The color is drifting during animation.'), null);
});

test('a handle needs a fresh outline alert on the figure, never a cached mesh reading', () => {
  const visit = { mode: 'surface', surfaceView: 'figure', act: 'surface-turn',
    anom: ['surface-faceting'], facetPeakPx: 3.74 };
  const reading = patch => check(['faceting'], [{ ...visit, ...patch }]);
  assert.match(reading({ frames: 0 }).detail, /3.74 CSS px/);
  assert.match(reading({ facetPeakPx: undefined }).detail, /size unavailable/);
  for (const change of [{ surfaceView: 'boy' }, { mode: 'pattern' }, { surfaceMixed: true },
    { anom: [], diagnostics: { surface: { handleErrorPx: 4 } } }, { anom: ['center-pixelated'] },
    { hidden: true }, { sleep: true }, { attended: false }]) assert.equal(reading(change).episodeId, null);
  const turn = { action: 'turn', matches: e => e.act === 'surface-turn' };
  assert.equal(check(['faceting'], [{ ...visit, act: 'load' }], turn).episodeId, null);
});

test('Time + Color needs comparable timed assignments and actual delayed pairs in a matching motion episode', () => {
  const base = JSON.parse(readFileSync(new URL('../fixtures/jet-motion.json', import.meta.url)));
  const tcInk = { samples: 4, pairs: 24, error: 80, peak: 120, moving: 16, moveError: 100,
    stillError: 40, delayed: 12, delayError: 79, maxLag: 3 };
  const jetMotion = { ...base, solver: 'flat', tcInk };
  const url = 'k=444&p=012&c=&print=jets&tc=c4.1.2_t2.0.1';
  const first = { ...original, id: 6, url, act: 'drag', chart: 'disc' };
  const read = (patch = {}, source = first) => {
    const n = { text: 'I spin things hard and have a discrepancy in the solution', category: 'visual',
      episodeId: 6, symptoms: ['tc-discrepancy'], hints: { act: 'rotate' } };
    return returnMeasurement(n, source, [row({ ...first, id: 1, jetMotion, ...patch }, 0)], gestureOf(n, source));
  };
  const observed = read({ zoom: 2 });
  assert.match(observed.detail, /camera moving 100.*delayed subset 79.*coincided.*unknown.*visually/);
  assert.equal(observed.episodeId, 1);
  assert.equal(read({ jetMotion: { ...jetMotion, solver: 'hyperbolic' } }).episodeId, 1);
  for (const patch of [{ act: 'play' }, { acts: ['tc'] }, { acts: ['visc'] }, { hidden: true },
    { jetsLook: 'fill' }, { print: 'clocks' }, { url: url + '&visc=2' }, { url: url.replace('012', '021') },
    { url: url.replace('t2.0.1', 't2.1.0') }, { jetMotion: { ...jetMotion, solver: 'mixed' } },
    { jetMotion: { ...jetMotion, solver: 'sphere' } }, { jetMotion: base, skips: 200, pops: 5 }])
    assert.equal(read(patch).episodeId, null);
  for (const patch of [{ delayed: 0 }, { delayed: 26 }, { maxLag: 0 }, { moving: 0, stillError: 80 }])
    assert.equal(read({ jetMotion: { ...jetMotion, tcInk: { ...tcInk, ...patch } } }).episodeId, null);
  for (const token of ['', 'c4.1.2', 't2.0.0', 't2.0.2']) {
    assert.equal(read({ url: 'tc=' + token }, { ...first, url: 'tc=' + token }).episodeId, null);
  }
  assert.equal(read({}, { ...first, acts: ['tc'] }).episodeId, null);
  assert.equal(read({}, { ...first, id: 7 }).episodeId, null);
  assert.equal(read({}, { ...first, jetMotion: { ...jetMotion, solver: 'hyperbolic' } }).episodeId, null);
});

test('a comparison uses the measured flush grade at the same scale and keeps projected spacing through rereads', () => {
  const data = { ...original, fidGrade: 'sharp', fidWorstGrade: 'blurry', fidelity: {
    dyeFootprintCssPx: 1.41, peakDyeFootprintCssPx: 2.11 } };
  const reread = slim(slim(data, config), config);
  assert.equal(reread.dyeFootprintCssPx, 1.41);
  assert.equal(reread.peakDyeFootprintCssPx, 2.11);
  const grade = d => check(['blurry'], [d]);
  const measured = { ...reread, id: 1, attended: true, frames: 120 };
  assert.match(grade(measured).detail, /sharp.*1\.216.*1\.41.*2\.11.*CSS px/);
  const unmeasured = slim({ ...data, fidelity: {}, fidGradeReported: false }, config);
  assert.equal(unmeasured.fidGrade, '');
  assert.equal(grade({ ...unmeasured, id: 1, attended: true, frames: 120 }).episodeId, null);
  for (const bad of [0, -1, 32769, true, '2', null, Infinity]) {
    assert.equal(slim({ fidelity: { dyeFootprintCssPx: bad } }, config).dyeFootprintCssPx, undefined);
  }
  for (const wrong of [{ zoom: 2 }, { zoom: null }, { jetsZoomChanged: true }, { jetsLook: 'fill' },
    { frames: 0 }, { hidden: true }, { focused: false }]) assert.equal(grade({ ...measured, ...wrong }).episodeId, null);
  assert.equal(grade({ fid: 'blurry' }).episodeId, null);
  assert.equal(check(['low-quality'], [data, { fidGrade: 'soft' }]).episodeId, 2);
  assert.match(grade({ anom: ['center-pixelated'], anomaliesOmitted: 3 }).detail, /center-pixelated.*3 alerts omitted/);
});

test('ghost reports require an explicit count with coverage or a matching alert', () => {
  const checkGhost = data => check(['ghosting'], [data]);
  for (const bad of [{ ghostGrade: 'severe', face: '99 ghosts' }, { ghostFrames: 4 },
    { ghostFrames: 4, ghostSamples: 0 }, { ghostFrames: 4, ghostSamples: 2 }, { ghostFrames: 3, ghostSamples: 40, ghostLostDetail: true }])
    assert.equal(checkGhost(bad).episodeId, null);
  assert.match(checkGhost({ ghostSamples: 80, ghostFrames: 0 }).detail, /0 ghost frames.*80 samples/);
  assert.match(checkGhost({ ghostSamples: 0, anom: ['generator-ghosting'] }).detail, /generator-ghosting/);
  const r = check(['ghosting', 'blurry'], [{ fidGrade: 'sharp' }, { ghostSamples: 71, ghostFrames: 7 }]);
  assert.deepEqual([r.episodeId, r.also[0].episodeId], [2, 1]);
  assert.match(r.detail, /7 ghost frames.*71 samples/);
  const marks = { samples: 4, drawn: 1, empty: 2, sharp: 1, exposed: 0, ghostFrames: 1 };
  const mark = data => check(['generator-visibility'], [{ ghostFrames: 2, ghostSamples: 10, generatorMarks: data }]);
  assert.match(mark(marks).detail, /1 draws, 2 empty, 1 unverified/);
  assert.equal(mark({ ...marks, empty: 5 }).episodeId, null);
});

test('a blank sample needs window counts, and cannot stand in for one missing figure', () => {
  const blank = { blankFramesMode: 'window-delta', blankFrames: 1, blankProbes: 5, frames: 0 };
  for (const change of [{ blankFramesMode: 'lifetime' }, { blankFrames: 0 }, { hidden: true }])
    assert.equal(check(['blank'], [{ ...blank, ...change }]).episodeId, null);
  assert.match(check(['blank'], [blank]).detail, /1 blank reading in 5 probes/);
  assert.match(check(['blank'], [{ ...blank, blankProbes: undefined }]).detail, /probe count unknown/);
  assert.match(check(['blank'], [{ anom: ['partial-blank'] }]).detail, /partial-blank/);
  const figure = check(['figure-loss', 'blank', 'pops'], [{ ...blank, frames: 120, print: 'scrolls' }]);
  assert.equal(figure.episodeId, null);
  assert.equal(figure.also, undefined);
});

test('incomplete figure details qualify both measured visits and alerts without creating a reading', () => {
  for (const print of ['clocks', 'scrolls']) {
    const sample = data => check(['figure-loss'], [{ print, popsOmitted: 2, anomaliesOmitted: 1, ...data }]);
    assert.equal(sample({ copyChecks: 3, unalignedChecks: 3 }).episodeId, null);
    assert.match(sample({ layoutChecks: 2, figureChecks: 5 }).detail, /5 figure checks.*1 alert omitted, 2 pops omitted/);
    const signaled = sample({ popKinds: { [print + '-copies']: 1 } });
    assert.match(signaled.detail, /copies ×1.*figure coverage unknown.*1 alert omitted, 2 pops omitted/);
  }
});

test('pop readings respect the event source, print and requested detector', () => {
  const play = { action: 'play', matches: e => e.act === 'play' };
  const r = data => check(['pops'], [{ act: 'play', popKinds: {
    'wheel-jerk-pop': 3, 'cadence-jerk-pop': 2, 'scrolls-copies': 7 }, ...data }], play);
  assert.equal(r({}).episodeId, null);
  assert.equal(r({ motionModes: { 'cadence-jerk-pop': ['coast', 'drag'] } }).episodeId, null);
  assert.equal(r({ motionModes: { 'cadence-jerk-pop': ['coast', 'play'] } }).detail, 'cadence-jerk-pop ×1');
  assert.equal(check(['quality-switch', 'pops'], [{ popKinds: { 'structure-pop': 1 } }]).episodeId, null);
  assert.match(check(['quality-switch'], [{ popKinds: { 'drs-snap': 2 }, droppedComparisons: 4 }]).detail, /drs-snap ×2.*4 GPU comparisons lost/);
});

test('paired timing retains sustained delay without counting skips or losing a separate hold', () => {
  const timing = (medianMs, samples = 40, patch = {}) => ({
    presentation: { pairs: 40, held: 0, lost: 0, latency: { medianMs, samples }, ...patch },
    loadContext: { v: 1, cpuStatus: 'observed', cpuPeak: 'nominal' },
  });
  const early = timing(12), late = timing(99);
  for (const visits of [[early, late], [late, early]]) {
    const m = check(['jitter'], visits);
    assert.equal(m.episodeId, visits.indexOf(late) + 1);
    assert.match(m.detail, /0 held, 0 co-presented over 40 timed pairs.*median draw to display 99 ms/);
    assert.equal(m.also, undefined);
    assert.equal(m.longestWait, undefined);
  }
  const pressured = check(['jitter'], [early, { ...late, loadContext: { ...late.loadContext, cpuPeak: 'serious' } }]);
  assert.equal(pressured.load, 'pressure');
  assert.equal(pressured.comparison.episodeId, 1);
  const held = timing(12, 40, { held: 1, maxHeldMs: 62 });
  const both = check(['jitter'], [held, late]);
  assert.equal(both.episodeId, 1);
  assert.equal(both.also.length, 1);
  assert.match(both.also[0].detail, /99 ms/);
  const overlap = check(['jitter'], [held, timing(99, 40, { held: 1, maxHeldMs: 111 })]);
  assert.match(overlap.longestWait.detail, /99 ms.*111 ms/);
  assert.equal(overlap.also, undefined);
  for (const visit of [timing(99, 2), timing(99, 41), timing(49), timing(500),
    { ...late, hidden: true }, { ...late, frames: 0 }, { ...late, attended: false }]) {
    const m = check(['jitter'], [early, visit]);
    assert.equal(m.episodeId, 1);
    assert.equal(m.also, undefined);
  }
});

test('legacy timing bins and page draw intervals remain separate from browser frame pairs', () => {
  const timing = (...data) => {
    const m = check(['jitter'], data);
    return [m, ...(m.also || [])];
  };
  const grid = { by: 'shown', drawHz: 60, presentation: { bins: [2, 1, 41, 34, 5] } };
  const pressure = cpuPeak => ({ v: 1, cpuStatus: 'observed', cpuPeak });
  const slow = { intMax: 346.45, verySlowF: 6, drawHz: 60, by: 'handover', counted: 0, loadContext: pressure('serious') };
  const quiet = { ...slow, verySlowF: 0, intMax: 16.7, loadContext: pressure('nominal') };
  const [pairs, bins, draw] = timing(grid, slow, quiet);
  assert.equal(pairs.episodeId, null);
  assert.equal(bins.episodeId, 1);
  assert.match(bins.detail, /34 at 25 ms, 5 at 33 ms or longer.*rounded.*spacing unknown/);
  assert.equal(draw.episodeId, 2);
  assert.equal(draw.load, 'pressure');
  assert.equal(draw.comparison.episodeId, 3);
  assert.match(draw.detail, /346\.45 ms.*6 very slow.*0 counted skips.*handover.*display time/i);
  assert.match(draw.comparison.detail, /0 very slow/);
  for (const change of [{ by: 'handover' }, { drawHz: 120 }, { presentation: { bins: [0, 0, 0, 0, 0] } }])
    assert.equal(timing({ ...grid, ...change }).length, 1);
  for (const change of [{ frames: 0 }, { hidden: true }, { focused: false }, { anom: ['view-switch-stall'] },
    { anom: ['tab-return'] }, { anom: ['cold-start-hitch'] }]) assert.equal(timing({ ...slow, ...change }).length, 1);
  const legacy = { intMax: 44, slowF: 2, drawHz: 60 };
  assert.equal(timing(quiet, legacy)[1].episodeId, 2);
  assert.equal(timing(quiet, { ...legacy, verySlowF: 0 })[1].episodeId, 1);
  assert.equal(timing(quiet, { ...legacy, frames: 12 })[1].episodeId, 1);
  assert.equal(timing(quiet, { ...legacy, hz: 120, drawHz: null })[1].episodeId, 1);
});

test('general artifacts use strong image alerts from a matching visit without turning probes into alerts', () => {
  const n = { text: 'I see visual artifacts after zooming.', category: 'visual', symptoms: ['artifacts'],
    episodeId: 100, hints: { act: 'zoom' } };
  const first = { ...original, act: 'drag', acts: ['zoom-pinch'], id: 100, zoom: 32 };
  const hit = { act: 'drag', acts: ['zoom-pinch'], zoom: 32, anom: ['content-vanished'],
    blankFramesMode: 'window-delta', blankFrames: 2, blankProbes: 21 };
  const measure = (...changes) => returnMeasurement(n, first, changes.map((a, i) => row({ ...hit, ...a }, i)), gestureOf(n, first));
  for (const name of ['blank-screen', 'content-vanished', 'partial-blank', 'white-swath', 'center-seam', 'border-stray-ink', 'severe-ghosting']) {
    const m = measure({ anom: [name] });
    assert.equal(m.episodeId, 1, name);
    assert.ok(m.detail.includes(name));
    assert.equal(m.detail.includes('blank readings'), !['center-seam', 'border-stray-ink', 'severe-ghosting'].includes(name));
  }
  for (const change of [{ anom: ['moderate-ghosting', 'tab-return'] }, { anom: [], ghostFrames: 20, ghostSamples: 21 },
    { anom: [], popKinds: { 'blank-pop': 1 } }, { hidden: true }, { attended: false }, { acts: [] }, { frames: 0 },
    { zoom: 1 }, { zoom: undefined }, { surfaceMixed: true }]) assert.equal(measure(change).episodeId, null);
  for (const change of [{ blankFramesMode: 'total' }, { blankProbes: 1 }, { blankProbes: null }, { blankFrames: 0 }])
    assert.doesNotMatch(measure(change).detail, /blank readings/);
  const several = measure({ zoom: 4 }, { anom: ['content-vanished', 'severe-ghosting', 'center-seam'], anomaliesOmitted: 2 });
  assert.equal(several.episodeId, 2);
  for (const word of ['center-seam', 'severe-ghosting', 'content-vanished', '2 alerts omitted']) assert.ok(several.detail.includes(word));
  const seam = returnMeasurement({ ...n, text: 'The seam is an artifact.' }, first, [row(hit, 0)], gestureOf(n, first));
  assert.equal(seam.label, 'seam or stray-ink detector');
  assert.equal(seam.episodeId, null);
});

test('regional dye samples survive two reads but cannot decide a blur report', () => {
  const data = { ...original, chart: 'disc', visiblePanes: 'pattern', fidGrade: 'sharp', fidelity: {
    regionPpt: { center: 1.001, top: .662, bottom: .416, left: 'oops', right: 0, unknown: 9 },
    peakRegionPpt: { center: 2.376, bottom: Infinity },
  } };
  const e = slim(slim(data, config), config);
  assert.deepEqual(e.regionPpt, { center: 1.001, top: .662, bottom: .416 });
  assert.deepEqual(e.peakRegionPpt, { center: 2.376 });
  const grade = x => check(['blurry'], [{ ...e, id: 1, attended: true, frames: 120, ...x }], undefined, data);
  assert.match(grade({}).detail, /sharp.*backing px\/texel.*top 0.662, bottom 0.416, center 1.*independent peaks center 2.38/);
  assert.equal(grade({ fidGrade: '', fid: '' }).episodeId, null);
});

test('a named area needs one complete Pattern sample, independent of the overall blur grade', () => {
  for (const chart of ['ring', 'uhp', 'disc']) for (const print of ['jets', 'fluid']) {
    const base = { ...original, chart, print, visiblePanes: 'pattern' };
    const read = (text, ...visits) => returnMeasurement({ text, category: 'visual', symptoms: ['blurry'] },
      base, visits.map((v, i) => row({ ...base, ...v }, i)));
    const words = 'The top half is sharper than the bottom half.';
    const last = { regionPpt: { top: 0.5, bottom: 2 } };
    const grade = { fidGrade: 'sharp', peakRegionPpt: last.regionPpt };
    const missing = read(words, grade, { regionPpt: { top: .5 } }, { regionPpt: { bottom: 2 } });
    assert.equal(missing.episodeId, 1);
    assert.equal(missing.also[0].episodeId, null);
    for (const patch of [{ visiblePanes: 'surface' }, { visiblePanes: 'mixed' }, { surfaceMixed: true },
      { chart: 'plane' }, { zoom: 2 }, { jetsZoomChanged: true }, { print: 'clocks' }, { frames: 0 },
      { attended: false, focused: false }, { regionPpt: { top: .5, bottom: 0 } }])
      assert.equal(read(words, { ...last, ...patch }).also[0].episodeId, null);
    const measured = read(words, grade, last);
    assert.equal(measured.episodeId, 1);
    assert.equal(measured.also[0].episodeId, 2);
    assert.match(measured.also[0].detail, /top 0.5, bottom 2 backing px\/texel/);
    assert.equal(read(words, last).episodeId, null);
    for (const area of ['middle', 'centre', 'center', 'left', 'right']) {
      const name = ['left', 'right'].includes(area) ? area : 'center';
      const areaOnly = read('Blurry in the ' + area + '.', { regionPpt: { [name]: 3 } });
      assert.equal(areaOnly.also[0].episodeId, 1);
      assert.match(areaOnly.also[0].detail, new RegExp(name + ' 3 backing'));
    }
    for (const text of ['The top bar shows blurry right now.', 'Blurry in the middle of a drag.',
      'It became blurry right after I left the menu.',
      'I clicked the bottom button. The pattern is blurry.']) assert.equal(read(text, grade).also, undefined);
  }
});

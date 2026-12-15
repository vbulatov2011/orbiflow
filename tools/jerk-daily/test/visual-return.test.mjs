import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { slim } from '../lib/telemetry.mjs';
import { returnMeasurement } from '../lib/return-reading.mjs';

const config = JSON.parse(readFileSync(new URL('../config.json', import.meta.url)));
const original = { print: 'jets', zoom: 1.216, chart: 'globe', jetsLook: 'glow' };
const row = (data, i) => ({ ...original, build: 'abc1234', frames: 120, id: i + 1, attended: true, ...data });
const check = (symptoms, visits, gesture, source = original) =>
  returnMeasurement({ category: 'visual', symptoms }, source, visits.map(row), gesture);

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

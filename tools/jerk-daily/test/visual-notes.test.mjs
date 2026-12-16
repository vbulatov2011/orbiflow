// Class: visual and cadence complaints from any surface/print/chart, with several devices, browsers,
// builds and actions in one window. Link what he named, count that evidence and replay that episode.
// Synthetic notes, public config and in-memory export rows only. No collector or lab.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { classify, joinNotes, visualBaselines } from '../lib/notes.mjs';
import { deviceKey, slim } from '../lib/telemetry.mjs';
import { fixQueue, isDetectorNote, requestFor, requestsIndex } from '../lib/score.mjs';
import { noteEpisode } from '../lib/recheck.mjs';
import { returnMeasurement } from '../lib/return-reading.mjs';
import { dayVerdicts } from '../lib/verdicts.mjs';

const cfg = JSON.parse(readFileSync(new URL('../config.json', import.meta.url)));
const ts = Date.parse('2026-12-14T18:27:00Z');
const mac = 'macOS 10.15 · Safari 26.6 · GPU';
const ipad = 'iPad · Chrome 159 · GPU';
const row = (id, opts = {}) => ({
  id, ts, durationMs: 1_000, frames: 60, primaryAction: 'drag', focused: true,
  app: 'orbiflow', host: 'github-pages', sig: '2*32', print: 'jets', chart: 'disc',
  deviceLabel: 'macOS 26 · Chrome 158 · M5 Max', dpr: 2, vp: '1841x1474',
  buildId: 'abcdef1', urlHash: 'k=2*32&print=jets', ...opts,
});
const ep = (id, opts = {}) => ({ ...slim(row(id, opts), cfg), attended: true });
const spoken = (text, dt = 0) => ({ id: 'n-synthetic-' + dt, text: 'Feedback for Orbiflow. ' + text, ts: ts + dt });
const join = (text, list, opts) => joinNotes([spoken(text)], list, cfg, opts)[0];
const queue = (items, recheck = []) => fixQueue({ notes: { items }, devices: {}, date: '2026-12-14', recheck }, cfg);
const safari = (id, opts) => ep(id, { deviceLabel: mac, vp: '800x600', sess: 's-test', ...opts });

// Any device and view, reversed order, same and different sessions, real
// pressure either side, quiet replays, and a page hidden at the end.
test('one gesture supplies the replay, skips and load even beside a worse switch', () => {
  const high = { v: 1, cpuStatus: 'observed', cpuPeak: 'critical', cpuLast: 'critical', cpuAgeMs: 1 };
  const unknown = { v: 1, cpuStatus: 'unsupported' };
  for (const [own, other] of [[high, unknown], [unknown, high]]) {
    const drag = { ...ep(81), frames: 224, skips: 8, counted: 7, tailSkips: 1, sess: 'a',
      hidden: true, reason: 'hidden', focused: false, loadContext: own };
    const worse = { ...ep(82, { ts: ts - 141000, primaryAction: 'centre' }), frames: 284,
      skips: 12, counted: 12, sess: 'b', loadContext: other };
    for (const rows of [[drag, worse], [worse, drag]]) {
      const n = join("It stutters but the skip count isn't updating.", rows);
      assert.equal(n.caught, 'no');
      assert.equal(n.episodeId, drag.id);
      assert.deepEqual(n.evidenceEpisodes, [drag.id]);
      assert.ok(n.episodes.includes(worse.id));
      assert.match(n.why, /7 skips in 224 frames of drag/);
      assert.match(n.why, /8 recorded.*1 excluded/);
      assert.doesNotMatch(n.why, /284 frames/);
      assert.deepEqual(n.loadContext, own);
      assert.equal(n.otherJerk.id, worse.id);
      assert.deepEqual(n.otherJerk.loadContext, other);
      assert.match(n.otherJerk.why, /12 skips in 284 frames of switch/);
      assert.equal(n.otherJerk.sess, undefined);
      const task = queue([n])[0];
      assert.ok(task.evidence.some(line => line.includes(n.id) && /Episode 82.*12 skips in 284 frames.*CPU pressure/.test(line)));
      assert.match(task.prompt, /repro-episode.mjs 81/);
      assert.doesNotMatch(task.prompt, /repro-episode.mjs 82/);
    }
    for (const sess of ['a', 'b']) {
      const quiet = join('The picture stutters.', [{ ...ep(83), sess }, { ...worse, act: 'drag' }]);
      assert.equal(quiet.caught, 'no', quiet.why);
      assert.equal(quiet.otherJerk.id, worse.id);
      assert.equal(quiet.loadContext, undefined);
    }
  }
});

test('a sharpness comparison is about the fuzzy view even when the sharper one is nearer', () => {
  const text = 'The STAR 642 diffusion looks quite sharp, whereas if I do STAR 532 it looks quite fuzzy, so maybe there is some scale parameter that can be improved to make it sharper-looking.';
  const globe = ep(16796, { sig: '*532', chart: 'globe', ts: ts - 2300, fidGrade: 'sharp', fidWorstGrade: 'sharp' });
  const disc = ep(16797, { sig: '*642', chart: 'disc', fidGrade: 'blurry', fidWorstGrade: 'blurry' });
  const missed = join(text, [disc, globe]);
  assert.equal(missed.category, 'visual');
  assert.ok(missed.symptoms.includes('blurry'));
  assert.equal(missed.namedViewParts.sig, globe.sig);
  assert.equal(missed.episodeId, globe.id);
  assert.deepEqual(missed.evidenceEpisodes, [globe.id]);
  assert.equal(missed.caught, 'no', missed.why);
  assert.equal(join(text, [disc]).caught, 'no-telemetry');
  const measured = join(text, [disc, ep(globe.id, { sig: '*532', chart: 'globe', ts: ts - 2300,
    fidGrade: 'blurry', fidWorstGrade: 'blurry' })]);
  assert.equal(measured.caught, 'yes', measured.why);
  assert.equal(classify('The Jets look fuzzy.').category, 'visual');
  assert.equal(classify('The Jets are no longer fuzzy.').category, 'other');
  assert.equal(classify('The Jets are not fuzzy.').category, 'other');
});

test('a sharpness comparison cannot borrow blur from other zooms or visits to the same globe', () => {
  const view = { sig: '*532', chart: 'globe', zoom: 1.216 };
  const selected = ep(16796, { ...view, ts: ts - 5700, fidGrade: 'sharp', fidWorstGrade: 'sharp' });
  const disc = ep(16797, { sig: '*642', chart: 'disc', ts: ts - 400, fidGrade: 'sharp' });
  const blurry = { ...view, fidGrade: 'blurry', fidWorstGrade: 'blurry', anomalies: [{ kind: 'center-pixelated' }] };
  const earlier = ep(16791, { ...blurry, zoom: 4.98, ts: ts - 33300 });
  const drag = ep(16795, { ...view, ts: ts - 9800, fidGrade: 'sharp', fidWorstGrade: 'soft' });
  const later = ep(16800, { ...blurry, ts: ts + 22400 });
  for (const text of ['The STAR 642 diffusion looks sharp whereas STAR 532 looks fuzzy.',
    'The globe looks blurry but the disc looks sharp.']) {
    const n = join(text, [earlier, drag, selected, disc, later]);
    assert.equal(n.episodeId, selected.id);
    assert.equal(n.caught, 'no', n.why);
    assert.match(n.why, /episode 16796.*sharp/);
    assert.deepEqual(n.evidenceEpisodes, [selected.id]);
    assert.ok(n.episodes.includes(earlier.id) && n.episodes.includes(later.id));
    assert.equal(join(text, [earlier, drag, { ...selected, fidGrade: 'blurry' }, disc, later]).caught, 'yes');
    assert.equal(join(text, [earlier, drag, { ...selected, fid: 'soft' }, disc, later]).caught, 'partly');
  }
});

test('ordinary blur cannot borrow a detector, worst grade or bar from another scale or visit', () => {
  const view = { sig: '*532', chart: 'globe', zoom: 1.216, jetsLook: 'glow', sess: 'current' };
  const selected = ep(1, { ...view, fidGrade: 'sharp', fidWorstGrade: 'sharp' });
  const prior = ep(2, { ...view, ts: ts - 33000, anomalies: [{ kind: 'center-pixelated' }] });
  const check = (other, best = selected, text = 'The globe looks blurry.') =>
    join(text, [other, best], { visualBaselines: { m5: { families: { blur: { n: 100, p75: 0, share: 0.1 } } } } });
  assert.equal(check(prior).caught, 'yes');
  for (const changed of [{ zoom: 4.98 }, { zoom: 0 }, { jetsLook: 'fill' }, { jetsZoomChanged: true },
    { sess: 'other' }, { sess: '' }, { hidden: true }, { focused: false }]) {
    for (const row of [prior, { ...prior, anom: [], fid: 'soft' }]) {
      const n = check({ ...row, ...changed });
      assert.equal(n.episodeId, selected.id);
      assert.equal(n.caught, 'no', n.why);
      assert.deepEqual(n.evidenceEpisodes, [selected.id]);
      assert.ok(n.episodes.includes(prior.id));
    }
  }
  assert.equal(check(prior, { ...selected, jetsZoomChanged: true }).caught, 'no');
  assert.equal(check(prior, { ...selected, zoom: null }).caught, 'no');
  const nearby = { ...prior, ts: ts + 4000, anom: [], fidGrade: 'blurry' };
  const bar = check({ ...nearby, zoom: 4.98 });
  assert.equal(bar.episodeId, selected.id);
  assert.equal(bar.caught, 'no', bar.why);
  assert.equal(check(nearby).caught, 'yes');
  const mixed = check({ ...prior, zoom: 4.98, anom: [...prior.anom, 'severe-ghosting'] }, selected,
    'The globe is blurry and I see ghosting.');
  assert.match(mixed.why, /severe-ghosting/);
  assert.doesNotMatch(mixed.why, /center-pixelated/);
  const away = check({ ...prior, sess: 'other', anom: [...prior.anom, 'severe-ghosting'] }, selected,
    'The globe is blurry and I see ghosting.');
  assert.doesNotMatch(away.why, /severe-ghosting|center-pixelated/);
  assert.deepEqual(away.evidenceEpisodes, [selected.id]);
});

test('a different or unidentified visit supplies context only, even during the same gesture', () => {
  const visualBaselines = { m5: { families: { ghost: { n: 100, p75: 0, share: 0.1 } } } };
  const words = 'I see ghosting while dragging.';
  const chosen = ep(51, { sess: 'current' });
  const warning = ep(52, { sess: 'current', ts: ts - 400, anomalies: [{ kind: 'severe-ghosting' }] });
  assert.equal(join(words, [chosen, warning], { visualBaselines }).caught, 'yes');
  for (const patch of [{ sess: 'elsewhere' }, { sess: '' }, { devId: 'another' }, { host: 'spacesheep' }, { app: 'cut' }]) {
    const other = { ...warning, ...patch, loadContext: { v: 1, cpuStatus: 'observed', cpuPeak: 'critical' } };
    for (const rows of [[other, chosen], [chosen, other]]) {
      const n = join(words, rows, { visualBaselines });
      assert.equal(n.episodeId, chosen.id);
      assert.equal(n.caught, 'no', n.why);
      assert.deepEqual(n.evidenceEpisodes, [chosen.id]);
      assert.ok(n.episodes.includes(other.id));
      assert.equal(n.loadContext, undefined);
    }
  }
  const missing = join(words, [chosen, warning].map(e => ({ ...e, sess: '' })), { visualBaselines });
  assert.deepEqual(missing.evidenceEpisodes, [chosen.id]);
  assert.equal(missing.caught, 'no');
});

test('comparison order and repeated chart names keep the faulty side of the comparison', () => {
  for (const text of [
    'The disc is sharp but the globe looks blurry.',
    'The globe looks blurry whereas the disc is sharp.',
    'The disc looks sharp. The globe looks fuzzy.',
    'The disc is sharp while the globe is pixelated.',
  ]) assert.equal(classify(text).viewParts.chart, 'globe', text);
  assert.deepEqual(classify('Jets on star 642 in the disc look fine, but star 532 looks blurry.').viewParts,
    { sig: '∗532', chart: null, print: 'jets' });
  assert.deepEqual(classify('Star 532 in the globe looks fuzzy but 642 looks sharp.').viewParts,
    { sig: '∗532', chart: 'globe', print: null });
  assert.deepEqual(classify('Star 532 looks fuzzy but 642 in the disc looks sharp.').viewParts,
    { sig: '∗532', chart: null, print: null });
});

test('held or co-presented pairs cannot be borrowed from another gesture, hidden view or missing timing', () => {
  const text = 'Play on Jets is jerky on my laptop.';
  const clean = ep(10, { primaryAction: 'play', skips: 0, by: 'shown' });
  const hit = { ...clean, id: 11, presentation: { pairs: 55, held: 0, lost: 1 } };
  const n = join(text, [hit]);
  assert.equal(n.caught, 'partly', n.why);
  assert.match(n.why, /Episode 11 recorded 0 held and 1 co-presented/);
  const other = join(text, [clean, { ...hit, ts: ts - 3000 }]);
  assert.equal(other.episodeId, 10);
  assert.equal(other.caught, 'no');
  for (const patch of [{ hidden: true }, { attended: false }, { focused: false }, { reason: 'pagehide' },
    { ts: ts - 31000 }, { sleep: true }, { host: 'local' }, { act: 'drag' }, { print: 'scrolls' },
    { surfaceMixed: true }, { presentation: { pairs: 0, lost: 1, pending: 4 } },
    { presentation: { pairs: 30, pending: 2, missing: 2, gaps: 1 } }, { presentation: { bins: [2, 0, 14, 1, 1] } }]) {
    const rejected = join(text, [{ ...hit, ...patch }]);
    assert.ok(!rejected.timingLead, JSON.stringify(patch));
    assert.doesNotMatch(rejected.why, /co-presented/);
  }
});

test('Draw on a spinning frieze ring needs Play on the named print and chart', () => {
  const words = "I'm looking at 2-2, infinity, and the ring is spinning under the draw layer, and there are notable jumps—skips.";
  const view = { sig: '22∞', print: 'draw', chart: 'ring' };
  const play = { ...view, primaryAction: 'play', playing: true, urlHash: 'k=22i&chart=ring&print=draw&play=1&rate=16' };
  const hit = ep(18930, { ...play, ts: ts - 15_000 });
  const others = [
    ep(1, { ...play, chart: 'plane', skips: 22 }),
    ep(2, { ...play, print: 'rings', skips: 22 }),
    ep(3, { ...view, primaryAction: 'turn', skips: 22 }),
    ep(4, { ...view, primaryAction: 'paint', skips: 22 }),
    ep(5, { ...play, primaryAction: 'play-rate', skips: 22 }),
  ];
  const n = join(words, [...others, hit]);
  assert.equal(n.category, 'jerk');
  assert.deepEqual(n.namedViewParts, view);
  assert.equal(n.hints.act, 'play');
  assert.equal(n.episodeId, hit.id);
  assert.deepEqual(n.evidenceEpisodes, [hit.id]);
  assert.equal(join(words, others).caught, 'no-telemetry');
  assert.equal(join('I spin the ring on 22∞ under the Draw layer and it skips.', [hit, ...others]).episodeId, 3);
});

test('the ring chart, Rings print, Draw print and hand gestures have separate cues', () => {
  for (const sig of ['∞∞', '∞×', '∞∗', '∗∞∞', '22∞', '2∗∞', '∗22∞']) {
    const n = classify(sig + ' in the Draw print. The ring is rotating and skips.');
    assert.equal(n.viewParts.chart, 'ring', sig);
    assert.equal(n.viewParts.print, 'draw', sig);
    assert.equal(n.actHint, 'play', sig);
  }
  assert.deepEqual(classify('The Rings print skips on the flat strip.').viewParts,
    { sig: null, print: 'rings', chart: 'plane' });
  assert.equal(classify('The ring is spinning on 3333.').viewParts.chart, null);
  assert.equal(classify('I draw a ring on the disc.').viewParts.print, null);
  assert.equal(classify('I draw a ring on the disc.').actHint, 'draw');
  assert.equal(classify('Drawing on the Draw layer stutters.').actHint, 'draw');
  assert.equal(classify('The Draw layer flickers.').actHint, null);
  assert.equal(classify('On 22∞ I spin the ring in the Draw view.').actHint, 'rotate');
  assert.equal(classify('I drag the picture as the ring is turning on 22∞.').actHint, 'scroll');
});

test('clunky motion and quality changes use different evidence across gestures', () => {
  for (const noun of ['Scrolling', 'Rotation', 'Zooming', 'Dragging', 'Pinching', 'Play']) {
    assert.equal(classify(noun + ' on Safari is really clunky.').category, 'jerk', noun);
    assert.ok(!classify(noun + ' is not clunky.').symptoms.includes('choppy'));
  }
  assert.equal(classify('I stopped animations. Scrolling is quite clunky.').actHint, 'scroll');
  assert.equal(classify('The transition while zooming is clunky.').category, 'visual');
  assert.equal(classify('The menu is clunky.').symptoms.includes('choppy'), false);
  assert.equal(classify('The clocks drift apart.').symptoms.includes('drift'), false);
  assert.equal(classify('While scrolling I see no drift.').symptoms.includes('drift'), false);
});

test('timing, pops and high CPU pressure cannot establish directional drift', () => {
  const wheel = ep(41, { primaryAction: 'wheel', skips: 20, pops: 3, popKinds: { 'wheel-jerk-pop': 3 },
    diagnostics: {loadContext: { v: 1, cpuStatus: 'observed', cpuPeak: 'critical' }} });
  const opts = { caughtJerk: () => ({ caught: 'yes', why: 'late frames' }) };
  const only = join('Scrolling quickly I can see obvious drift.', [wheel], opts);
  assert.equal(only.category, 'visual');
  assert.equal(only.caught, 'no');
  assert.equal(only.episodeId, 41);
  assert.match(only.why, /directional drift/);
  const both = join('Scrolling is clunky and the picture drifts.', [wheel], opts);
  assert.equal(both.caught, 'partly');
  assert.match(both.why, /directional drift/);
  assert.match(both.why, /late frames/);
});

test('adjacent colours are a design request even if an unrelated brightness pop fired', () => {
  for (const phrase of ['adjacent pebbles of the same color', 'neighbouring tiles with the same colour']) {
    const n = join('I want to avoid ' + phrase + '.', [ep(1, { pops: 3, popKinds: { 'rim-intensity-pop': 3 } })]);
    assert.equal(n.category, 'feature');
    assert.equal(n.caught, 'no');
    assert.ok(!n.why.includes('intensity'));
  }
  assert.ok(classify('The colors change color when motion stops.').symptoms.includes('colour'));
});

test('visible, unfocused hand input gives a qualified replay only for the exact named gesture', () => {
  const text = 'Scrolling on Star 732 in Safari is really clunky.';
  const other = safari(81, {sig:'*732', ts:ts-40_000, primaryAction:'turn', actions:['turn','wheel']});
  const exact = {...safari(82, {sig:'*732', ts:ts-1000, primaryAction:'wheel', skips:32}),
    focused:false, hidden:false, sleep:false, attended:false, hand:true };
  const opts = { caughtJerk: () => ({ caught: 'yes', why: 'late frames' }) };
  const n = join(text, [other,exact], opts);
  assert.equal(n.episodeId,82);
  assert.deepEqual(n.evidenceEpisodes,[82]);
  assert.equal(n.caught,'partly');
  assert.match(n.why,/without focus/);
  assert.equal(exact.attended,false);
  for (const change of [{ts:ts-6000}, {hidden:true}, {sleep:true}, {hand:false}, {sig:'*238'}, {act:'ambient'}]) {
    assert.equal(join(text,[other,{...exact,...change}],opts).episodeId,81);
  }
  const focused = safari(83, {sig:'*732', ts:ts-2000, primaryAction:'wheel'});
  assert.equal(join(text,[other,exact,focused],opts).episodeId,83);
});

test('rotational symmetry is a feature of the view, and a gesture needs separate words', () => {
  const pinch = ep(51, { sig: '336', primaryAction: 'zoom-pinch', actions: ['zoom-pinch', 'zoom', 'wheel'],
    fidGrade: 'blurry', zoom: 2.59 });
  const turn = ep(52, { sig: '336', primaryAction: 'turn', ts: ts - 16000, fidGrade: 'sharp', zoom: 1 });
  for (const feature of ['6-fold rotation', 'three fold rotation', 'sixfold rotation', '12‑fold rotations',
    'n-fold rotational symmetry', 'rotation centre', 'rotation center', 'rotation of order 6']) {
    const text = 'On 336 the disc around the ' + feature + ' looks blurry.';
    assert.equal(classify(text).actHint, null, text);
    const n = { ...join(text, [pinch, turn]), id: 'n-1214-224006' };
    assert.equal(n.episodeId, pinch.id, text);
    const [v] = dayVerdicts('2026-12-14', [n], [pinch, turn], cfg);
    assert.equal(v.episodeId, pinch.id);
    assert.equal(v.outcome, 'hit');
    assert.equal(classify('When I rotate the picture, ' + text).actHint, 'rotate');
    assert.equal(classify('While scrolling, ' + text).actHint, 'scroll');
  }
  const both = 'On 336 I tried +1 color on 6-fold rotation and +2 on 3-fold rotation. The disc around the 6-fold rotation looks blurry.';
  assert.equal(classify(both).actHint, null);
  assert.equal(classify('The rotation looks janky on 336.').actHint, 'rotate');
  assert.equal(classify('The disk looks blurry after turning twice.').actHint, 'rotate');
});

test('a recorded Safari turn outranks incidental drags and tab returns for rotation', () => {
  const note = 'The Star 732 rotation on Safari is quite clunky.';
  for (const act of ['turn', 'surface-turn']) {
    const intended = safari(71, { sig: '*732', primaryAction: act, ts: ts - 3000 });
    const controls = ['drag', 'tab-return', 'tab-return-reload'].map((primaryAction, i) =>
      safari(72 + i, { sig: '*732', primaryAction, skips: 45 }));
    const n = join(note, [...controls, intended, ep(81, { sig: '*732', primaryAction: act }),
      safari(82, { sig: '*238', primaryAction: act })]);
    assert.equal(n.episodeId, 71);
    assert.deepEqual(n.evidenceEpisodes, [71]);
    assert.equal(n.caught, 'no');
    const pinch = safari(84, { sig: '*732', primaryAction: 'zoom-pinch', actions: ['zoom-pinch', act], ts: ts - 1000 });
    assert.equal(join(note, [...controls, intended, pinch]).episodeId, 84);
  }
});

test('an active, corroborated privacy-sized Safari note finds the right browser without claiming public Macs', () => {
  const drag = safari(11, { ts: ts - 25_000 });
  const play = safari(12, { ts: ts - 1_000, primaryAction: 'play', urlHash: 'k=2*32&print=jets&play=1' });
  const wheel = safari(15, { ts: ts - 40_000, primaryAction: 'wheel', anomalies: [{ kind: 'wheel-cadence-jerk' }] });
  const chrome = ep(13, { primaryAction: 'ambient', skips: 60, buildId: 'aaaaaaa' });
  assert.equal(drag.devKey, 'other');
  const words = 'I am scrolling on 2Star 3.2 in Safari and there is jitter.';
  const [a, b] = joinNotes([spoken(words, -10_000), spoken('Things on 2-star 3-2 jump at first play but telemetry is not reflecting that.')], [chrome, play, drag, wheel, safari(14, { ts: ts + 15_000, durationMs: 16_000, primaryAction: 'play' })], cfg);
  assert.equal(a.devKey, 'm5');
  assert.equal(a.episodeId, 11);
  assert.equal(a.caught, 'yes');
  assert.equal(a.otherJerk.id, 15);
  assert.equal(a.otherJerk.supports, true);
  assert.match(a.why, /Replay 11.*alert came from episode 15/);
  for (const change of [{ sess: 'different' }, { ts: ts - 41000 }, { hidden: true }]) {
    const [n] = joinNotes([spoken(words, -10000)], [{ ...drag, devKey: 'm5' }, { ...wheel, devKey: 'm5', ...change }], cfg);
    assert.equal(n.caught, 'no', n.why);
    assert.equal(n.otherJerk?.supports, undefined);
  }
  assert.equal(b.episodeId, 12);
  assert.ok(!b.why.includes('wheel-cadence-jerk'), 'a Wheel anomaly says nothing about Play');
  assert.ok(!b.evidenceEpisodes.includes(wheel.id));
  const prompt = queue([a, b])[0].prompt;
  for (const id of [11, 12]) assert.match(prompt, new RegExp('repro-episode.mjs ' + id + '\\b'));
  assert.ok(!prompt.includes('s-test'));
  assert.equal(b.build, play.build);
  assert.equal(b.url, play.url);
  assert.equal(b.browser, 'Safari');
  assert.equal(isDetectorNote(b), true);
  assert.match(b.telemetry, /repro-episode\.mjs 12\b/);
  assert.equal(drag.devKey, 'other');
  assert.equal(deviceKey(row(1, { deviceLabel: mac, vp: '800x600' }), cfg), 'other');
  assert.equal(deviceKey(row(1, { deviceLabel: mac, vp: '800x600', deviceId: 'test-known' }),
    { ...cfg, private: { deviceIds: { m5: ['test-known'] } } }), 'm5');
  for (const list of [[chrome], [chrome, safari(9, { sig: '3333' })], [safari(9, { dpr: 1 })],
    [safari(9, { deviceLabel: 'macOS 10.15 · Safari 17.0 · GPU' })], [safari(9, { primaryAction: 'play' })],
    [{ ...drag, attended: false }], [drag, safari(8, { sess: 's-different' })]]) {
    const n = join(words, list);
    assert.equal(n.caught, 'no-telemetry', JSON.stringify(list.map(e => e.id)));
    assert.ok(!n.telemetry?.includes('repro-episode.mjs'));
  }
  // Play and a wheel can be recorded in the same episode. Only the motion it
  // describes can let a hand-cadence detector answer a complaint.
  const mixed = ep(16, { primaryAction: 'play', actions: ['wheel', 'play'], anomalies: [{ kind: 'wheel-cadence-jerk' }] });
  const switched = ep(17, { primaryAction: 'tc', actions: ['tc', 'play'], skips: 15 });
  const spinning = join('I pressed play and now it stutters.', [mixed, switched]);
  assert.equal(spinning.caught, 'no');
  assert.deepEqual(spinning.evidenceEpisodes, [mixed.id]);
  assert.equal(join('As I scroll it stutters.', [mixed]).caught, 'yes');
  assert.equal(join('Everything stutters.', [drag]).caught, 'no-telemetry');
  assert.equal(join('I see jitter on the iPad in Safari.', [chrome, drag]).devKey, 'ipad');
});

test('same device, different browsers, builds, prints, charts or surfaces do not answer a complaint', () => {
  const left = ep(1, { deviceLabel: mac, sig: '∞*∞', chart: 'uhp', ts: ts - 10_000, urlHash: 'k=i*i&chart=uhp' });
  const words = 'In Safari on infinity star infinity half plane, the bottom part is cut off.';
  const rest = [{ dev: 'Mac · Chrome 150', devModel: 'Chrome', browser: 'Chrome' }, { chart: 'disc' },
    { print: 'pebbles' }, { sig: '3f*∞×' }, { build: 'aaaaaaa' }].map((o, i) =>
    ({ ...left, id: i + 2, ts: ts - 75_000, anom: ['viewport-clip'], ...o }));
  const n = join(words, [...rest, left]);
  assert.equal(n.episodeId, left.id);
  assert.equal(n.caught, 'no');
  assert.match(n.why, /viewport/);
  assert.deepEqual(n.evidenceEpisodes, [left.id]);
  const [q] = queue([n]);
  assert.deepEqual(q.episodes, [left.id]);
  assert.match(q.prompt, /repro-episode\.mjs 1 replays/);
  assert.equal(q.url, left.url);
});

test('figure loss and clipping require the corresponding detector, unrelated pops cannot hide them', () => {
  const base = visualBaselines(Array.from({length: 25}, (_, i) => ep(i, {
    ts: ts - i * 600_000, print: 'scrolls', layoutChecks: 2, figureChecks: 40 })), cfg);
  const hit = (text, event) => join(text, [ep(1, { print: 'scrolls', ...event })], { visualBaselines: base });
  const pop = kind => ({ popEvents: [{ kind }], pops: 1 });
  const anomaly = kind => ({ anomalies: [{ kind }] });
  for (const [text, yes, no] of [
    ['The scrolls keep appearing and disappearing.', pop('local-figure-pop'), pop('chroma-pop')],
    ['The scrolls are jumping as I drag.', pop('local-figure-pop'), pop('thickness-pop')],
    ['The bottom part is cut off.', { anomalies: [{ kind: 'viewport-clip', pane: 'pattern', edge: 'bottom' }] }, anomaly('border-stray-ink')],
    ['The picture no longer fits in my window.', anomaly('viewport-clip'), pop('uhp-bottom-pop')],
    ['There is a black screen.', pop('partial-blank-pop'), pop('local-figure-pop')],
  ]) {
    assert.equal(hit(text, yes).caught, 'yes', text);
    assert.equal(hit(text, no).caught, 'no', text);
  }
  for (const kind of ['wheel-jerk-pop', 'cadence-jerk-pop', 'uhp-top-pop', 'uhp-bottom-pop', 'partial-blank-pop', 'zoom-quality-pop', 'local-figure-pop']) {
    assert.equal(hit('The picture pops.', pop(kind)).caught, 'yes', kind);
  }
  for (const kind of ['zoom-cadence-jerk', 'visual-stall']) assert.equal(hit('The picture stutters.', anomaly(kind)).caught, 'yes', kind);
  assert.equal(hit('It jumps on screen.', anomaly('visual-stall')).caught, 'yes');
  for (const [kind, family] of [['local-figure-pop', 'figure'], ['viewport-clip', 'clip'], ['zoom-quality-pop', 'switch']]) {
    const event = ep(1, { ...pop(kind), ...anomaly(kind) });
    const counts = visualBaselines([event], cfg)[event.devKey].families;
    for (const key of [family, 'pops', 'any']) assert.equal(counts[key].p75, 1, kind + ' counted twice');
  }
  assert.notEqual(classify('The menu label is cut off.').category, 'visual');
});

test('counter delay is measured on the selected episode and does not certify display or override a miss', () => {
  const words = "It stutters but the skip count isn't updating.";
  const m = { mode: 'on', account: 22, canvas: 19, writes: 3, maxWaitMs: 121, pendingMs: 74 };
  const recorded = ep(11, { skips: 4, diagnostics: { skipMeter: { ...m, raw: 'discard' } } });
  assert.deepEqual(recorded.skipMeter, m);
  const n = join(words, [recorded]);
  assert.match(n.why, /skip total 22 · canvas 19 · pending 74 ms · 3 counter updates, longest completed wait 121 ms/);
  assert.equal(n.caught, 'no');
  assert.doesNotMatch(join(words, [ep(12, { markFace: '6 skips' })]).why, /canvas/);
  assert.doesNotMatch(join(words, [{ ...recorded, hidden: true }]).why, /canvas 19/);
  assert.match(join(words, [ep(13, { skipMeter: { ...m, mode: 'fullscreen' } })]).why, /bar hidden in full screen/);
  for (const patch of [{ mode: 'private' }, { account: -1 }, { writes: 0.4 }, { maxWaitMs: false }]) {
    assert.equal(ep(14, { skipMeter: { ...m, ...patch } }).skipMeter, undefined);
  }
});

test('what he said the meter missed outranks detections, including counters stuck and missing local jumps', () => {
  for (const text of [
    'Things are jerking and the skips is not being updated.',
    "It stutters but the skip count isn't updating.",
    'The scrolls jump as I drag. The telemetry should count these under pops.',
    'The scrolls are appearing and disappearing. This is not always counted as pops.',
    'The top part is clipped and the meter never registers it.',
  ]) {
    const n = join(text, [ep(1, { anomalies: [{ kind: 'viewport-clip' }], popEvents: [{ kind: 'local-figure-pop' }], skips: 10 })]);
    assert.equal(n.caught, 'no', text);
    assert.equal(isDetectorNote(n), true, text);
    assert.equal(queue([n])[0].kind, 'detector');
  }
  assert.ok(isDetectorNote({ category: 'visual', detectorBug: true }));
  assert.ok(isDetectorNote({ category: 'jerk', meterMissedClaim: true }));
  for (const text of ['The new build has not updated, the skips are okay.', 'The skip counter is updating.',
    'The telemetry should count skips per minute.', 'The zoom is not updating when I hit the button.']) {
    assert.equal(classify(text).meterMissedClaim, false, text);
  }
});

test('a crowded window replays the chosen action, never an arbitrary middle row, also on recheck', () => {
  const pad = (id, opts) => ep(id, { deviceLabel: ipad, vp: '1376x894', sig: 'oooo', print: 'scrolls', ...opts });
  const matches = pad(9, { ts: ts - 9_000, urlHash: 'k=oooo&print=scrolls' });
  const list = [pad(1, { ts: ts - 120_000 }), pad(2, { ts: ts - 20_000, sig: 'ooooooo', print: 'pebbles', primaryAction: 'info' }),
    pad(3, { primaryAction: 'info' }), matches];
  const n = join('On O-O-O-O, the scrolls are appearing and disappearing while I drag and not always counted as pops.', list);
  const q = queue([n])[0];
  assert.equal(q.url, matches.url);
  assert.match(q.prompt, /repro-episode\.mjs 9 replays/);
  assert.ok(!q.episodes.includes(2));
  assert.equal(noteEpisode(n, new Map(list.map(e => [e.id, e]))).id, matches.id);
});

test('an exact note ID beats a nearby heading, and unrelated historical complaints stay off the queue', () => {
  const idx = requestsIndex('## Mon 14 Dec 2026, 09:04, spoken · n-1214-090402\n## Mon 14 Dec 2026, 09:04, spoken · n-1214-090416\n');
  assert.equal(requestFor({ id: 'n-1214-090416', pt: '2026-12-14 09:04' }, idx, cfg).heading, idx[1].heading);
  assert.equal(requestFor({ id: 'n-1214-090459', pt: '2026-12-14 09:04' }, idx, cfg), null);
  const builds = { abcdef1: { id: 'abcdef1', known: true, onMain: true, commitsBehind: 12, hoursBehind: 3 } };
  const stale = suffix => join('The jets stutter.', [ep(1, { buildId: 'abcdef1' + suffix })], { builds }).buildLag;
  assert.equal(stale('@dirty.behind'), null);
  assert.equal(stale('@behind').hoursBehind, 3);
  const n = join('The jets stutter.', [ep(1)]);
  const old = { devKey: 'm5', noteTs: n.ts - 1000, sig: '2*32', print: 'jets', status: 'waiting', category: 'jerk', view: '2*32 · jets', text: 'Synthetic', fixCommit: '0000000' };
  const prior = [{ chart: 'disc' }, { chart: 'uhp' }, { category: 'ui' }, { category: 'feature' }, { category: 'math' }]
    .map((o, i) => ({ ...old, noteId: 'old-' + i, ...o }));
  assert.deepEqual(queue([n], prior)[0].earlierNoteIds, ['old-0']);
});

// Spoken permutations of the sphere's three cones or three mirror corners.
// Keep exact spellings, chart, print, device, attendance and time independent.
test('a spoken spherical triple can match a reordered recording in the named chart on the named device', () => {
  const sphere = (id, sig, opts = {}) => ep(id, { sig, chart: 'stereo', urlHash: 'k=' + sig + '&chart=stereo', ...opts });
  const words = (sig, chart = 'stereographic') => 'On my MacBook I see obvious skips in ' + sig + ' Jets ' + chart + '. It is not reflected in the skips.';
  for (const [spoken, recorded, distractor] of [
    ['3-2-3', '332', '*332'], ['three two four', '432', '532'], ['235', '532', '432'],
    ['star 3-2-3', '*332', '332'], ['star 2-4-3', '*432', '432'], ['2-4-2', '224', '225'],
  ]) {
    const right = sphere(51, recorded, { ts: ts - 2000 });
    const list = [sphere(52, distractor), sphere(53, recorded, { chart: 'globe' }),
      sphere(54, recorded, { print: 'clocks' }), sphere(55, recorded, { deviceLabel: ipad, vp: '1376x894' }), right];
    const n = join(words(spoken), list);
    assert.equal(n.episodeId, right.id, spoken);
    assert.deepEqual(n.viewParts, { sig: recorded, print: 'jets', chart: 'stereo' });
    assert.equal(n.url, right.url);
    assert.equal(n.detectorBug, true);
    assert.match(n.telemetry, /repro-episode\.mjs 51\b/);
    assert.equal(join(words(spoken), list.slice(0, -1)).episodeId, undefined, spoken);
  }
  const exact = sphere(33, '323', { ts: ts - 21000 });
  const alias = sphere(34, '332');
  const literal = join(words('3-2-3'), [alias, exact]);
  assert.equal(literal.episodeId, exact.id);
  assert.equal(literal.hints.view, '323 · jets · stereo');
  for (const wrong of [sphere(35, '3*2'), sphere(36, '333'), sphere(37, '3*3'),
    { ...alias, ts: ts - 3600000 }, { ...alias, attended: false }]) {
    assert.equal(join(words('3-2-3'), [wrong]).episodeId, undefined);
  }
  for (const [spoken, chart] of [['globe', 'globe'], ['Peirce quincuncial', 'peirce'], ['equal-area disc', 'lambert']]) {
    assert.equal(join(words('3-2-3', spoken), [alias, sphere(38, '233', { chart })]).episodeId, 38);
  }
  assert.equal(join(words('star 2-4-3', 'projective disc'), [alias, sphere(39, '*432', { chart: 'projdisc' })]).episodeId, 39);
  assert.equal(classify('Projective disc on the torus.').viewParts.chart, 'proj');
});

// The same signature, camera gesture and active window can span several
// drawings. A different camera alone is still a turn of the same one.
test('named drawings and their evidence stay together through nearby camera turns', () => {
  const base = visualBaselines(Array.from({ length: 25 }, (_, i) => ep(i, { ts: ts - i * 600_000 })), cfg);
  const drawing = (id, sv, opts = {}) => ep(id, { mode: 'surface', sig: '×', chart: 'globe', primaryAction: 'surface-turn', sess: 'boy-visit',
    urlHash: 'k=x&print=jets&tab=surface&eye=' + id + '_0_1' + (sv ? '&sv=' + sv : ''), ...opts });
  const first = drawing(1, 'boy', { ts: ts - 4000 });
  const also = drawing(2, 'boy', { ts: ts - 15000 });
  const other = drawing(3, 'roman', { anomalies: [{ kind: 'blank-screen' }] });
  const figure = drawing(4, '', { anomalies: [{ kind: 'blank-screen' }] });
  const report = (words, rows) => join(words, rows, { visualBaselines: base });
  const words = 'There is a black screen while rotating Boy’s surface.';
  const safe = report(words, [other, first, also, figure]);
  assert.equal(safe.episodeId, 1);
  assert.equal(safe.surfaceView, 'boy');
  assert.equal(safe.caught, 'no');
  assert.equal(report(words, [other, figure]).caught, 'no-telemetry');
  const close = report('There is a black screen while rotating the surface view.', [first, { ...other, ts: ts - 20000 }]);
  assert.equal(close.episodeId, 1);
  assert.equal(close.caught, 'no');
  assert.equal(report('There is a black screen on the Roman surface.', [first, other]).caught, 'yes');
  const moved = report('The picture pops while rotating Boy’s surface.', [first, { ...also, popKinds: { 'thickness-pop': 1 } }, other]);
  assert.deepEqual(moved.evidenceEpisodes.sort(), [1, 2]);
  assert.equal(moved.caught, 'yes');
  for (const sess of ['another', '']) {
    const separate = report('The picture pops while rotating Boy’s surface.',
      [{ ...also, sess, popKinds: { 'thickness-pop': 1 } }, first]);
    assert.deepEqual(separate.evidenceEpisodes, [1]);
    assert.equal(separate.caught, 'no');
  }
  assert.equal(report('There is a black screen on the globe.', [other]).caught, 'no-telemetry');
  const saved = drawing(5, 'boy', { mode: 'pattern', primaryAction: 'turn', urlHash: 'k=x&sv=boy&print=jets' });
  assert.equal(report(words, [saved]).caught, 'no-telemetry');
  const mixed = drawing(6, 'roman', { startUrlHash: first.url, anomalies: [{ kind: 'blank-screen' }] });
  assert.equal(report(words, [mixed]).caught, 'no-telemetry');
  const ambiguous = report('There is a black screen in the Surface view.', [mixed]);
  assert.equal(ambiguous.caught, 'partly');
  assert.equal(ambiguous.surfaceMixed, true);
  assert.equal(ambiguous.url, null);
  assert.equal(classify('The Klein bottle drawing looks blurry.').surfaceView, 'bottle');
  assert.equal(classify('The Klein bottle drawing looks blurry.').viewParts.chart, null);
  assert.equal(classify('The Klein disc looks blurry.').viewParts.chart, 'klein');
  assert.equal(classify('The flat plane on the Klein bottle looks blurry.').surfaceView, undefined);
  assert.equal(classify('The torus looks blurry.').surfaceView, undefined);
});

// A compressed viewport can show just one pane even while Cut is open.
test('Cut keeps a hidden pane from answering for a visible one on phones', () => {
  const base = visualBaselines(Array.from({ length: 25 }, (_, i) => ep(i, { ts: ts - i * 600_000 })), cfg);
  const cut = (mode, opts = {}) => ep(1, { mode, decomposing: true, vp: '443x771', anomalies: [{ kind: 'blank-screen' }],
    urlHash: 'k=2*32&print=jets&dec=1' + (mode === 'surface' ? '&tab=surface' : ''), ...opts });
  const report = (name, row) => join('There is a black screen in the ' + name + '.', [row], { visualBaselines: base });
  const surface = 'Surface view', disc = 'Poincaré disc';
  assert.equal(report(surface, cut('pattern')).caught, 'no-telemetry');
  assert.equal(report(disc, cut('surface')).caught, 'no-telemetry');
  assert.equal(report(disc, cut('pattern')).caught, 'yes');
  assert.equal(report(surface, cut('surface')).caught, 'yes');
  for (const opts of [{ vp: '1376x894' }, { diagnostics: { surfaceView: 'figure' } }, { primaryAction: 'surface-turn' }]) {
    assert.equal(report(surface, cut('pattern', opts)).caught, 'yes');
  }
});

// Sweep device asides, handle counts, other features, nearby tabs and
// unrelated readings. The alert and the last mesh sample can disagree.
test('a blocky shape stays geometric across a device aside (n-1214-212149)', () => {
  const note = "I'm looking at two handles shape on my phone, and it's looking kind of blocky, so we need a smoother presentation there.";
  const shape = ep(18240, { sig: 'oo', mode: 'surface', primaryAction: 'surface-turn', ts: ts - 3000,
    urlHash: 'k=oo&tab=surface', fidGrade: 'sharp', diagnostics: { surface: { handleErrorPx: 1.14 } },
    anomalies: [{ kind: 'surface-faceting', handleErrorPx: 3.74 }, { kind: 'surface-faceting', handleErrorPx: 2.2 }] });
  const phone = { ...shape, devKey: 'pixel10', hand: true, focused: false, hidden: true, reason: 'hidden' };
  assert.equal(phone.facetPeakPx, 3.74);
  assert.equal(slim(phone, cfg).facetPeakPx, 3.74);
  const other = { ...phone, id: 91, sig: 'o', ts };
  const wrongTab = { ...phone, id: 92, mode: 'pattern', surfaceView: undefined, url: 'k=oo', ts };
  const match = join(note, [other, wrongTab, phone]);
  assert.equal(match.episodeId, phone.id);
  assert.match(match.why, /3\.74 CSS px in episode 18240/);
  assert.doesNotMatch(match.why, /blur detector/);
  assert.equal(join(note, [other, wrongTab]).episodeId, undefined);
  for (const patch of [{ surfaceView: 'roman' }, { surfaceView: 'boy' }, { surfaceMixed: true }])
    assert.equal(join(note, [{ ...phone, ...patch }]).episodeId, undefined);
  assert.equal(join(note, [{ ...phone, frames: 0 }]).episodeId, undefined);
  assert.equal(join(note, [{ ...phone, sig: 'oo2' }]).episodeId, phone.id);
  assert.equal(join(note, [{ ...phone, anom: ['center-pixelated'] }]).caught, 'no');
  for (const device of ['phone', 'iPad', 'laptop', 'Pixel 10']) {
    assert.ok(classify("The handle on my " + device + " is looking sort of blocky.").symptoms.includes('faceting'));
    assert.ok(!classify("The handle on my " + device + " and the picture looks blocky.").symptoms.includes('faceting'));
  }
  assert.equal(ep(90, { diagnostics: { surface: { handleErrorPx: 9 } }, anomalies: [
    { kind: 'surface-alias-risk', handleErrorPx: 6 }, { kind: 'surface-faceting', handleErrorPx: '7' },
  ] }).facetPeakPx, undefined);
});

// A general complaint can have a lead in a specific replay. Do not
// borrow alerts from nearby sessions, unseen views or unrelated actions.
test('generic visual artifacts show only qualified evidence on the replay (n-1214-212004)', () => {
  const note = "After zooming in on Star-642 and scrolling, I'm getting some significant visual artifacts.";
  const replay = ep(18220, { sig: '*642', mode: 'pattern', chart: 'uhp', print: 'clocks', ts: ts - 6000,
    primaryAction: 'drag', actions: ['drag', 'zoom-pinch', 'turn'], urlHash: 'k=*642&chart=uhp&print=clocks',
    anomalies: [{ kind: 'content-vanished' }], blankFramesMode: 'window-delta', blankFrames: 2, blankProbes: 21 });
  const n = join(note, [replay]);
  assert.equal(n.caught, 'partly', n.why);
  assert.match(n.why, /18220 recorded content-vanished \(2 blank readings in 21 probes\)/);
  for (const kind of ['blank-screen', 'partial-blank', 'white-swath', 'severe-ghosting']) {
    const m = join('A visual glitch.', [{ ...replay, anom: [kind] }]);
    assert.equal(m.caught, 'partly', kind);
    if (kind === 'severe-ghosting') assert.doesNotMatch(m.why, /blank readings/);
  }
  for (const change of [{ ts: ts - 60_000 }, { hidden: true }, { attended: false }, { sig: '*632' },
    { acts: ['drag'] }, { anom: ['tab-return', 'moderate-ghosting', 'cold-start-hitch'] }]) {
    assert.doesNotMatch(join(note, [{ ...replay, ...change }]).why, /recorded content-vanished|specific artifact/);
  }
  const other = { ...replay, id: 18219, ts: ts - 9000 };
  assert.equal(join(note, [other, { ...replay, anom: [] }]).caught, 'no');
  const nearby = { ...other, anom: ['center-seam'] };
  const selected = join(note, [nearby, replay]);
  assert.equal(selected.caught, 'partly');
  assert.match(selected.why, /18220 recorded content-vanished/);
  assert.doesNotMatch(selected.why, /center-seam/);
  const noHit = join(note, [nearby, { ...replay, anom: [] }]);
  assert.equal(noHit.caught, 'no');
  assert.doesNotMatch(noHit.why, /center-seam|seam or stray-ink/);
  for (const kind of ['center-seam', 'border-stray-ink']) {
    const seam = { ...replay, anom: [kind] };
    const alert = join(note, [seam]);
    assert.equal(alert.caught, 'partly');
    assert.ok(alert.why.includes(kind));
    assert.doesNotMatch(alert.why, /blank readings/);
  }
  assert.equal(join('I see a seam and artifacts.', [replay]).caught, 'no');
  assert.equal(join('There are artifacts or moire when spinning the surface.', [replay]).caught, 'no');
  const explicit = join('Visual artifacts that the meter did not show.', [replay]);
  assert.equal(explicit.caught, 'no');
  assert.equal(explicit.detectorBug, true);
  assert.equal(classify("The meter did not show the button.").meterMissedClaim, false);
  assert.equal(classify("I saw a glitch which the detector didn't catch.").meterMissedClaim, true);
});

test('a blocky handle is surface geometry, independent of the raster sharpness of the pattern', () => {
  const handle = 'In the unfolding view, the shape for OX, the handle is quite blocky.';
  const surface = ep(3, { sig: 'o×', mode: 'surface', primaryAction: 'surface-turn', ts: ts - 7000,
    chart: 'uhp', fidGrade: 'sharp', urlHash: 'k=ox&chart=uhp&tab=surface', anomalies: [{kind: 'center-pixelated'}] });
  const wrong = [ep(1, { sig: 'o', mode: 'unfold', primaryAction: 'unfold' }),
    ep(2, { sig: 'o×', mode: 'pattern', chart: 'uhp', anomalies: [{kind: 'surface-faceting'}] })];
  const n = join(handle, [...wrong, surface]);
  assert.equal(n.hints.view, 'o×');
  assert.equal(n.episodeId, surface.id);
  assert.deepEqual(n.evidenceEpisodes, [surface.id]);
  assert.match(n.url, /tab=surface/);
  assert.equal(n.caught, 'no');
  assert.match(n.why, /facet/);
  assert.doesNotMatch(n.why, /blur detector/);
  assert.equal(queue([n])[0].kind, 'missed-note');
  assert.equal(join(handle, wrong).episodeId, undefined);
  const matched = { ...surface, anom: ['surface-faceting'] };
  const base = visualBaselines(Array.from({length: 25}, (_, i) => ep(i, { ts: ts - i * 600_000 })), cfg);
  assert.equal(join(handle, [matched], { visualBaselines: base }).caught, 'yes');
  assert.equal(join('The blocky handle on OX is not registered by the meter.', [matched]).detectorBug, true);
  assert.deepEqual(classify('The picture is blocky.').symptoms, ['pixelated']);
  assert.ok(classify('A faceted shape in 3D.').symptoms.includes('faceting'));
  assert.ok(!classify('The handle is not blocky.').symptoms.includes('faceting'));
  for (const prep of ['on', 'for', 'of', 'in']) {
    assert.ok(classify('The handle ' + prep + ' OX looks quite blocky.').symptoms.includes('faceting'));
    assert.ok(!classify('The handle ' + prep + ' OX is not blocky.').symptoms.includes('faceting'));
  }
  assert.ok(classify('The handles on O star star are faceted.').symptoms.includes('faceting'));
  for (const text of ['The handle on OX and the picture is blocky.', 'The handle on the picture is blocky.',
    'The handle on OX is small. The picture is blocky.']) {
    assert.deepEqual(classify(text).symptoms, ['pixelated'], text);
  }
  assert.equal(classify('An ox in the field.').viewHint, null);
  assert.equal(classify('The handle on o×.').viewHint, 'o×');
  assert.equal(join(handle, [surface, { ...wrong[1], devKey: 'ipad' }]).episodeId, surface.id);
  assert.equal(join(handle, [{ ...surface, mode: 'unfold' }]).episodeId, surface.id);
  assert.equal(join('The OX unfolding is not there yet.', [...wrong, surface]).viewParts.sig, 'o×');
  assert.equal(joinNotes([{ ...spoken(handle), text: 'Feedback for gyroscope. The handle is blocky.' }], [surface], cfg).length, 0);
});

// Same gestures, unrelated detections, and the same words away from the measured regions.
test('cut edges, feature names and moving surfaces require their own evidence', () => {
  const base = visualBaselines(Array.from({length: 25}, (_, i) => ep(i, { ts: ts - i * 600_000 })), cfg);
  const joinAt = (text, list) => join(text, list, { visualBaselines: base });
  const words = 'The yellow band marking the cut is a little jagged on one side.';
  const label = 'When scrolling in the cut menu, the names of features are jumping.';
  const spin = 'When spinning the surface, there are artifacts or moire at the top of the bowl.';
  const other = ep(11, { pops: 5, popEvents: [{kind: 'thickness-pop'}], anomalies: [{ kind: 'border-stray-ink' }] });
  for (const text of [words, label, spin]) assert.equal(joinAt(text, [other]).caught, 'no', text);
  const cut = ep(12, { ts: ts - 8000, primaryAction: 'cut', anomalies: [{ kind: 'cut-band-jagged' }] });
  const target = joinAt(words, [cut, ep(13, {primaryAction: 'slide', actions: ['slide', 'cut']})]);
  assert.equal(target.episodeId, cut.id);
  assert.equal(target.caught, 'yes');
  const cutBands = { checked: 2, jagged: 0, handleEnds: 2, jaggedEnds: 0, maxPx: 0 };
  for (const fields of [{ cutBands }, { diagnostics: { cutBands } }]) {
    const quiet = ep(16, { ...fields, primaryAction: 'cut', mode: 'surface', decomposing: true });
    assert.deepEqual(slim(quiet, cfg).cutBands, cutBands);
    const note = joinAt(words, [quiet]);
    assert.equal(note.caught, 'no');
    assert.match(note.why, /handle ends 0\/2/);
  }
  assert.match(joinAt(words, [ep(17, { primaryAction: 'cut', mode: 'surface', decomposing: true })]).why, /No measured inner join/);
  const hit = { ...cutBands, jagged: 1, jaggedEnds: 1, maxPx: 0.37 };
  for (const anomalies of [[], [{ kind: 'cut-band-jagged' }]]) {
    const settled = ep(18, { primaryAction: 'cut', mode: 'surface', decomposing: true, frames: 0,
      diagnostics: { cutBands: hit }, anomalies });
    const result = joinAt(words, [settled]);
    assert.equal(result.caught, 'yes');
    assert.match(result.why, /handle ends 1\/2/);
  }
  assert.equal(joinAt(label, [ep(14, { anomalies: [{kind: 'feature-label-jump'}] })]).caught, 'yes');
  const risk = ep(15, { primaryAction: 'surface-turn', anomalies: [{ kind: 'surface-alias-risk' }] });
  const partial = joinAt(spin, [risk]);
  assert.equal(partial.caught, 'partly');
  assert.match(partial.why, /aliasing risk/);
  assert.equal(joinAt('The letters are jagged.', [cut]).caught, 'no');
  assert.equal(joinAt('There is moiré on a flat pattern.', [risk]).caught, 'no');
});

test('a named Cut handle requires a jagged handle end on the selected cut', () => {
  const baseline = visualBaselines(Array.from({ length: 25 }, (_, i) => ep(i, { ts: ts - i * 600_000 })), cfg);
  const named = 'When I highlight the handle, the yellow band marking the cut is jagged on the inside edge.';
  const generic = 'The yellow band marking the cut is jagged on the inside edge.';
  const check = (text, ...rows) => join(text, rows, { visualBaselines: baseline });
  const view = { primaryAction: 'cut', sig: 'o**', print: 'chain', mode: 'surface', decomposing: true,
    sessionId: 'test-cut', urlHash: 'k=o**&print=chain&s=aA&tab=surface' };
  const warning = [{ kind: 'cut-band-jagged' }];
  const otherJoins = { checked: 4, jagged: 2, handleEnds: 2, jaggedEnds: 0, maxPx: 0.37 };
  const handle = { ...otherJoins, jaggedEnds: 2 };
  for (const frames of [0, 60]) for (const anomalies of [[], warning]) {
    const sample = cutBands => ep(18, { ...view, frames, anomalies, diagnostics: { cutBands } });
    const other = sample(otherJoins);
    assert.equal(check(generic, other).caught, 'yes');
    const miss = check(named, other);
    assert.equal(miss.caught, 'no');
    assert.match(miss.why, /cut-band warning in episode 18.*handle ends 0\/2/);
    const unchecked = check(named, sample({ ...otherJoins, handleEnds: 0 }));
    assert.equal(unchecked.caught, 'no');
    assert.match(unchecked.why, /no handle ends checked/);
    const hit = check(named, sample(handle));
    assert.equal(hit.caught, 'yes');
    assert.match(hit.why, /cut-band-jagged in 1 episode.*handle ends 2\/2/);
  }
  const legacy = ep(19, { ...view, anomalies: warning });
  assert.equal(check(generic, legacy).caught, 'yes');
  const unknown = check(named, legacy);
  assert.equal(unknown.caught, 'no');
  assert.match(unknown.why, /cut-band warning in episode 19.*No measured inner join/);

  // A matching settled sample can arrive after the selected gesture.
  const gesture = ep(20, view);
  const late = ep(21, { ...view, ts: ts + 1000, frames: 0, primaryAction: 'ambient', cutBands: handle });
  const result = check(named, gesture, late);
  assert.equal(result.episodeId, 20);
  assert.equal(result.caught, 'yes');
  assert.match(result.why, /Episode 21 .*handle ends 2\/2/);
  for (const mode of ['pattern', 'full']) {
    const split = { ...late, mode, surfaceView: 'figure', vp: '1440x900' };
    assert.equal(check(named, gesture, split).caught, 'yes');
    assert.match(check(generic, gesture, split).why, /Episode 21 .*handle ends 2\/2/);
    for (const selection of ['bB', null]) {
      const wrong = check(generic, gesture, { ...split, cutBands: { ...handle, selection } });
      assert.equal(wrong.caught, 'no');
      assert.doesNotMatch(wrong.why, /handle ends 2\/2/);
    }
  }
  assert.equal(check(named, gesture, { ...late, url: 'k=o**&print=chain&s=bB&tab=surface' }).caught, 'no');
  for (const selection of ['bB', null])
    assert.equal(check(named, gesture, { ...late, cutBands: { ...handle, selection } }).caught, 'no');
  const earlier = { ...late, url: 's=bB', cutBands: { ...handle, selection: 'aA' } };
  assert.equal(check(named, gesture, earlier).caught, 'yes');
  assert.match(check(named, gesture, earlier).why, /sampled s=aA/);
});

test('upper-outline coverage belongs to the selected turn and requires a completed GPU read', () => {
  const words = 'When spinning the surface there are artifacts or moire at the top of the bowl.';
  const turn = { sig: '3333', mode: 'surface', primaryAction: 'surface-turn', urlHash: 'k=3333&tab=surface' };
  const counts = (q, c, r) => ({ surfaceAliasQueued: q, surfaceAliasChecks: c, surfaceAliasRisks: r });
  const read = ep(31, { ...turn, diagnostics: counts(4, 3, 0) });
  const noRead = ep(32, { ...turn, ...counts(2, 0, 0) });
  const hit = ep(33, { ...turn, diagnostics: counts(3, 2, 1) });
  const legacy = ep(34, turn);
  const report = join(words, [read]);
  assert.match(report.why, /episode 31 · 3\/4 crops read · 0 with aliasing risk/);
  assert.equal(report.caught, 'no');
  assert.match(join(words, [noRead]).why, /No completed sample/);
  const skipped = join(words, [ep(37, { ...turn, ...counts(0, 0, 0) })]);
  assert.match(skipped.why, /no crops queued/);
  assert.doesNotMatch(skipped.why, /0 with aliasing risk/);
  assert.match(join(words, [legacy]).why, /No confirmed upper-outline reading/);
  assert.equal(join(words, [hit]).caught, 'partly');
  for (const patch of [{ surfaceMixed: true }, { act: 'drag', acts: [] }, { surfaceView: 'roman' }, { hidden: true }]) {
    assert.doesNotMatch(join(words, [{ ...read, ...patch }]).why, /3\/4 crops read/);
    assert.ok(['no', 'no-telemetry'].includes(join(words, [{ ...hit, ...patch }]).caught));
  }
  const levels = list => visualBaselines(list, cfg)[read.devKey].families.surfaceAlias;
  assert.equal(levels([legacy, noRead]).n, 0);
  assert.equal(levels([read]).share, 0);
  assert.equal(levels([hit]).share, 1);
  assert.equal(levels([ep(35, { ...turn, anomalies: [{ kind: 'surface-alias-risk' }] })]).n, 1);
  for (const bad of [counts(3, 4, 0), counts(1, 0, 1), counts(4, '2', 0), counts(1, 1, -1)]) {
    assert.equal(ep(36, bad).surfaceAliasQueued, undefined);
  }
});

// Sweep changed repetitions, a missing mirror or spoken digit and a reordered
// spherical triple. No near match may become evidence of a hit or a miss.
test('a nearby recording is a lead only, even with skips, a high CPU reading and a matching gesture', () => {
  for (const [words, sig, opts] of [
    ['Three star to Jets is jerky on my iPad.', '3*22', { deviceLabel: ipad, vp: '1376x894' }],
    ['After zooming 732 I see jerks.', '*732', { primaryAction: 'zoom-pinch' }],
    ['Looking at 22/3 after coloring, the rotation is quite janky, seeing a lot of skips.', '2223', {}],
    ['When adjusting the twist on the 777, things are jumping and jittery.', '77777777', { primaryAction: 'slide' }],
    ['On 2, 3, 4 in the cut menu when scrolling the names of features are jumping unpleasantly.', '432',
      { chart: 'globe', decomposing: true, urlHash: 'k=432&dec=1' }],
  ]) {
    const row = { ...ep(53, { sig, skips: 7, ...opts }), sess: 'raw-session', hand: true,
      loadContext: { v: 1, cpuStatus: 'observed', cpuPeak: 'critical' } };
    const note = { ...join(words, [row]), id: 'n-1214-102700' };
    assert.equal(note.nearbyEpisode?.id, 53, words);
    assert.equal(note.nearbyEpisode.sig, sig);
    assert.equal(note.caught, 'no-telemetry');
    assert.equal(note.episodeId, undefined);
    assert.deepEqual(note.episodes, []);
    assert.equal(note.build, null);
    assert.equal(note.url, null);
    assert.equal(noteEpisode(note, new Map([[row.id, row]])), null);
    assert.doesNotMatch(JSON.stringify(note.nearbyEpisode), /raw-session|critical|urlHash/);
    assert.deepEqual(queue([note]), []);
    for (const v of dayVerdicts('2026-12-14', [note], [row], cfg)) {
      assert.equal(v.episodeId, null);
      assert.equal(v.readings, null);
      assert.equal(v.cpuPeak, undefined);
    }
    const conflict = { ...row, id: 54, build: 'defabc2' };
    assert.equal(join(words, [row, conflict]).nearbyEpisode, undefined);
    for (const patch of [{ ts: ts + 31000 }, { ts: ts - 31000 }, { hidden: true }, { focused: false },
      { sleep: true }, { producer: 'lab' }, { attended: false }, { frames: 0 }, { surfaceMixed: true },
      { id: 'bad' }, { devKey: 'other', dev: 'unrelated' }, { act: 'ambient', acts: [], hand: false }]) {
      assert.equal(join(words, [{ ...row, ...patch }]).nearbyEpisode, undefined, words + JSON.stringify(patch));
    }
    assert.equal(join(words, [row], { reach: ts }).nearbyEpisode, undefined);
  }
});

test('nearby activity cannot override exact views, named devices, browsers, other digits or visible panes', () => {
  const words = 'On my MacBook in Chrome I see skips on 223 Jets, rotating it.';
  const row = { ...ep(42, { sig: '2223', skips: 2 }), hand: true };
  const found = join(words, [row, { ...row, id: 43, ts: ts - 1000, sig: '223' }]);
  assert.equal(found.episodeId, 43);
  assert.equal(found.nearbyEpisode, undefined);
  for (const patch of [{ devKey: 'ipad' }, { print: 'clocks' }, { browser: 'Safari' }, { sig: '2233' },
    { sig: '2*23' }, { sig: '233' }, { sig: '3222' }, { act: 'play', acts: [] }]) {
    assert.equal(join(words, [{ ...row, ...patch }]).nearbyEpisode, undefined, JSON.stringify(patch));
  }
  const cut = 'On 234 in the cut menu when scrolling the names of features are jumping unpleasantly.';
  assert.equal(join(cut, [{ ...row, sig: '432', chart: 'globe', decomposing: false }]).nearbyEpisode, undefined);
  assert.equal(join(cut, [{ ...row, sig: '432', chart: 'disc', decomposing: true }]).nearbyEpisode, undefined);
  const mismatch = join('In Safari, 223 Jets is skipping.', [{ ...row, sig: '223' }]);
  assert.match(mismatch.why, /other browser|another browser/i);
  assert.doesNotMatch(mismatch.why, /other devices/);
  const gesture = join('On 223 Jets when I drag with my mouse things are slow and jerky.',
    [{ ...row, sig: '223', act: 'play', acts: [] }, row]);
  assert.equal(gesture.hints.act, 'drag');
  assert.match(gesture.why, /was recorded.*without a matching drag/);
  assert.equal(gesture.nearbyEpisode, undefined);
  assert.equal(gesture.episodeId, undefined);
  const claim = join(words + ' The meter is not showing the skips.', [row]);
  assert.equal(claim.detectorBug, true);
  assert.equal(claim.caught, 'no');
  assert.equal(claim.nearbyEpisode.id, 42);
  const task = queue([claim])[0];
  assert.deepEqual(task.episodes, []);
  assert.match(task.prompt, /Nearby only.*repro-episode\.mjs 42/);
});

test('a repeated digit lost in speech permits only an unambiguous, provisional Surface turn', () => {
  for (const sig of ['333', '444']) {
    const words = 'When quickly spinning the ' + sig + ' sheep I see artifacts or moire at the top of the bowl.';
    const turn = ep(15930, { sig: sig + sig[0], mode: 'surface', primaryAction: 'surface-turn' });
    const n = join(words, [turn]);
    assert.equal(n.nearbyEpisode?.id, turn.id);
    assert.equal(n.episodeId, undefined);
    assert.equal(n.namedViewParts.sig, sig);
    assert.equal(n.caught, 'no-telemetry');
    assert.deepEqual(queue([n]), []);
    const exact = { ...turn, id: 12, sig };
    assert.equal(join(words, [turn, exact]).episodeId, 12);
    assert.equal(join(words, [turn, { ...exact, sig: '523' }]).nearbyEpisode, undefined);
    assert.equal(join(words, [turn, { ...exact, sig: '523', ts: ts - 120000 }]).nearbyEpisode?.id, turn.id);
    for (const patch of [{ attended: false }, { frames: 0 }, { act: 'drag', acts: [] }, { surfaceView: 'roman' }]) {
      assert.equal(join(words, [{ ...turn, ...patch }]).nearbyEpisode, undefined);
    }
  }
});

test('a garbled repeated star requires the actual cut, never an unrelated signature or a choice between cuts', () => {
  const words = 'I just did a cut of the O star-style on my computer. The yellow band marking the cut is jagged.';
  const cut = ep(52, { primaryAction: 'cut', mode: 'surface', sig: 'o**' });
  const joined = join(words, [cut]);
  assert.equal(joined.hints.view, 'o∗');
  assert.equal(joined.episodeId, 52);
  assert.equal(joined.viewParts.sig, 'o**');
  assert.equal(join(words, [{ ...cut, act: 'cut-select', acts: ['cut-select', 'cut'] }]).episodeId, 52);
  assert.equal(join(words, [{ ...cut, act: 'cut-select', acts: ['cut-select'] }]).episodeId, undefined);
  for (const rows of [[{ ...cut, sig: 'o*3' }], [{ ...cut, act: 'slide' }], [cut, { ...cut, id: 53, sig: 'o*2' }]]) {
    assert.equal(join(words, rows).episodeId, undefined);
  }
  assert.equal(join(words, [cut, { ...cut, id: 54, sig: 'o*' }]).episodeId, 54);
});

// Distinct charts in one window, only the superseded chart, no correction,
// a stale correction, and another request between the two clips.
test('a chart correction picks the corrected replay and keeps both original notes', () => {
  const first = spoken('The Riemann sphere is very slow.');
  const correction = spoken('Scratch that. That was projective disk.', 16_000);
  const other = spoken('Move the menu.', 8000);
  const old = ep(41, {sig:'o', chart:'riemann', urlHash:'k=o&chart=riemann'});
  const proj = ep(42, {sig:'o', chart:'proj', urlHash:'k=o&chart=proj', ts: ts - 5000});
  const list = [old, proj];
  const [matched, retained] = joinNotes([first, correction], list, cfg);
  assert.equal(matched.episodeId, 42);
  assert.deepEqual(matched.evidenceEpisodes, [42]);
  assert.equal(matched.text, first.text);
  assert.equal(retained.text, correction.text);
  assert.equal(joinNotes([correction, first], list, cfg)[0].episodeId, 42);
  assert.equal(joinNotes([first, correction], [old], cfg)[0].caught, 'no-telemetry');
  for (const group of [[first], [first, other, correction], [first, {...correction,ts:ts+181000}]]) {
    assert.equal(joinNotes(group, list, cfg)[0].episodeId, 41);
  }
});

// Class: inner gaps on moving Poincaré discs, across gestures, devices and
// prints. A tooth on the outline, a brightness change and a gap are distinct.
test('a moving disc strip and a jagged outline require separate evidence', () => {
  const note = 'The canter dust instead should merge to make a smooth circle without jagged edges. ' +
    'Also, when I’m rotating, I see a strip—uh, strip—appearing around the edge of the point curve disc.';
  const strip = 'While rotating I see a gap just inside the rim of the Poincaré disc.';
  const disc = (id, extra = {}) => ep(id, {
    sig: '*642', print: 'clocks', chart: 'disc', zoom: 1, mode: 'pattern', deviceLabel: ipad,
    vp: '1376x894', urlHash: 'k=*642&print=clocks', ...extra,
  });
  const base = visualBaselines(Array.from({length: 25}, (_, i) => disc(i, { ts: ts - i * 600_000 })), cfg);
  const check = (text, eps) => join(text, eps, { visualBaselines: base });
  const prior = disc(7, { ts: ts - 9443, actions: ['drag', 'play-gen', 'play-control'],
    skips: 8, pops: 12, popKinds: { 'rim-intensity-pop': 3, 'visual-jump': 9 },
    anomalies: [{kind: 'border-stray-ink'}, {kind: 'center-seam'}, {kind: 'surface-alias-risk'}] });
  const later = disc(12, { ts: ts + 40190, actions: ['drag', 'print-menu'] });
  const old = check(note, [later, prior]);
  assert.equal(old.episodeId, prior.id);
  assert.equal(old.devKey, 'ipad');
  assert.equal(old.category, 'visual');
  assert.equal(old.caught, 'no');
  assert.match(old.why, /rim gap/);
  assert.match(old.why, /jagged or angular/);
  const seen = disc(8, { anomalies: [{kind: 'disc-rim-gap', source: 'clocks'}] });
  assert.equal(check(strip, [seen]).caught, 'yes');
  const mixed = check(note, [seen]);
  assert.equal(mixed.caught, 'partly');
  assert.match(mixed.why, /disc-rim-gap/);
  assert.match(mixed.why, /no detector looks for jagged/);
  for (const word of ['jagged', 'ragged', 'aliased']) {
    const text = 'While I rotate, the edge of the disc looks ' + word + '.';
    assert.equal(check(text, [seen]).caught, 'no', text);
  }
  for (const text of ['The disc has no jagged edges.', 'The disc looks smooth without jagged edges.']) {
    assert.ok(!classify(text).symptoms.includes('aliasing'));
  }
  assert.ok(!classify('No strip around the disc edge when rotating.').symptoms.includes('disc-rim-gap'));
  assert.ok(!classify('When rotating the Klein disc I see a strip around its edge.').symptoms.includes('disc-rim-gap'));
  assert.equal(check('At rest I see a dark band along the rim of the disc.', [seen]).caught, 'no');
});

test('only motion on the matching disc can answer a rim gap complaint', () => {
  const event = { kind: 'disc-rim-gap', source: 'clocks' };
  const hit = (id, extra = {}) => ep(id, { sig: '*642', print: 'clocks', mode: 'pattern', sessionId: 'same-visit', anomalies: [event], ...extra });
  const base = visualBaselines(Array.from({ length: 25 }, (_, i) => ep(i, { ts: ts - i * 600_000 })), cfg);
  for (const [primaryAction, words] of [['turn', 'turning'], ['drag', 'dragging'], ['wheel', 'scrolling'], ['play', 'playing']]) {
    const text = 'On star 642 Clocks I see a dark band on the inside edge of the disc while ' + words + '.';
    const extras = [{ sig: '*732' }, { chart: 'uhp' }, { mode: 'surface' }, { print: 'jets' }, { primaryAction: 'ambient', anomalies: [] }];
    const others = extras.map((change, i) => hit(20 + i, { primaryAction, ...change }));
    const eps = [hit(6, { primaryAction, ts: ts - 7000 }), ...others];
    const n = join(text, eps, { visualBaselines: base });
    assert.equal(n.episodeId, 6, words);
    assert.deepEqual(n.evidenceEpisodes, [6]);
    assert.equal(n.caught, 'yes');
    assert.equal(join(text, others, { visualBaselines: base }).caught, 'no-telemetry');
    const menu = hit(10, { primaryAction: 'print-menu', actions: [primaryAction, 'print-menu'] });
    assert.equal(join(text, [menu], { visualBaselines: base }).caught, 'yes');
    const mixed = join(text, [hit(5, { primaryAction, anomalies: [] }), menu], { visualBaselines: base });
    assert.ok(mixed.evidenceEpisodes.includes(10));
    assert.equal(mixed.caught, 'yes');
    assert.equal(join(text, [hit(7, { primaryAction, anomalies: [], popKinds: { 'rim-intensity-pop': 8 } })],
      { visualBaselines: base }).caught, 'no');
  }
  const text = 'A strip opens around the edge of the Poincaré disc while rotating.';
  const seen = hit(9, { primaryAction: 'print-menu', actions: ['turn', 'print-menu'], print: 'scrolls', anomalies: [{ ...event, source: 'scrolls' }] });
  assert.equal(join(text, [{ ...seen, acts: [] }], { visualBaselines: base }).caught, 'no-telemetry');
  assert.notEqual(join(text, [hit(11, { print: 'scrolls' })], { visualBaselines: base }).caught, 'yes');
  assert.equal(join(text, [seen], { visualBaselines: base }).caught, 'yes');
  assert.equal(join(text, [hit(1, { print: 'jets' })], { visualBaselines: base }).caught, 'no');
});

test('figure readings distinguish reused walks, failed alignment and missing evidence without overruling the user', () => {
  for (const print of ['clocks', 'scrolls']) {
    const words = 'The ' + print + ' are appearing and disappearing. This is not always counted as pops.';
    const view = { print, mode: 'pattern', sig: 'oooo', urlHash: 'k=oooo&print=' + print };
    const payload = { copyChecks: 0, unalignedChecks: 0, layoutChecks: 165, figureChecks: 1730 };
    const counts = list => visualBaselines(list, cfg)[list[0].devKey].families.figure;
    const reused = ep(15297, { ...view, diagnostics: payload });
    assert.equal(reused.figureChecks, 1730);
    assert.equal(slim(reused, cfg).layoutChecks, 165);
    assert.equal(counts([reused]).share, 0);
    const withHit = ep(15297, { ...view, ...payload, pops: 1, popEvents: [{ kind: print + '-copies' }] });
    for (const e of [reused, withHit]) {
      const n = join(words, [e]);
      assert.equal(n.caught, 'no');
      assert.match(n.why, /Episode 15297 · no new copy comparison · 1730 figure checks across 165 layout pairs/);
    }
    const skipped = ep(1, { ...view, copyChecks: 4, unalignedChecks: 4, layoutChecks: 7, figureChecks: 0 });
    assert.equal(counts([skipped]).n, 0);
    assert.match(join(words, [skipped]).why, /0\/4 copy comparisons aligned · 0 figure checks/);
    const aligned = ep(2, { ...view, copyChecks: 4, unalignedChecks: 2 });
    assert.equal(counts([aligned]).n, 0);
    assert.match(join(words, [aligned]).why, /2\/4 copy comparisons aligned · visible copy coverage unknown/);
    const visible = { ...aligned, visibleCopyChecks: 1 };
    assert.equal(counts([visible]).n, 1);
    assert.match(join(words, [visible]).why, /2\/4 copy comparisons aligned · 1 with a visible copy checked/);
    assert.equal(counts([{ ...aligned, visibleCopyChecks: 0 }]).n, 0);
    for (const d of [{}, { copyChecks: 8 }, { copyChecks: 3, unalignedChecks: 8 }, { layoutChecks: 0, figureChecks: 1 },
      { layoutChecks: 7, figureChecks: '9' }]) {
      const old = ep(3, { ...view, diagnostics: d });
      assert.equal(counts([old]).n, 0);
      assert.match(join(words, [old]).why, /figure coverage unknown/);
    }
    for (const patch of [{ hidden: true }, { mode: 'surface' }, { surfaceMixed: true }, { frames: 0 }]) {
      assert.doesNotMatch(join(words, [{ ...reused, ...patch }]).why, /1730 figure checks/);
    }
  }
});

// Both copy walkers, both directions, independent note windows, dropped
// details and unrelated color changes. The 9-minute baseline stays intact.
test('identify the pop retained in the replay separately from matching alerts in other gestures', () => {
  for (const print of ['scrolls', 'clocks']) {
    const name = print + '-copies', other = print === 'scrolls' ? 'clocks-copies' : 'scrolls-copies';
    const view = { print, mode: 'pattern', sig: 'oooo', sess: 'replay', urlHash: 'k=oooo&print=' + print };
    const hit = (id, delta, kind) => ep(id, { ...view, ts: ts + delta, pops: 1, popEvents: [{ kind }] });
    const words = 'The ' + print + ' are appearing and disappearing. This is not always counted as pops.';
    const before = hit(11, -42000, name);
    const after = { ...hit(14, 19000, 'local-figure-pop'), anom: ['local-figure-pop'], popsOmitted: 2,
      loadContext: { v: 1, cpuStatus: 'observed', cpuPeak: 'critical' }, sess: 'private-tab' };
    const wrong = hit(12, -29000, other);
    const baseline = visualBaselines([wrong], cfg)[wrong.devKey].families;
    assert.equal(baseline.figure.n, 0);
    assert.equal(baseline.pops.p75, 0);
    assert.equal(baseline.any.p75, 0);
    const quiet = hit(13, 0, 'chroma-pop');
    const n = join(words, [after, wrong, quiet, before]);
    assert.equal(n.episodeId, 13);
    assert.equal(n.caught, 'no');
    assert.match(n.why, /9 minutes around the note.*figure coverage unknown/);
    const [group] = n.popEvidence;
    assert.match(group.replay, /No retained local figure pop.*chroma-pop ×1/);
    assert.deepEqual(group.others.map(e => e.id), [11, 14]);
    assert.equal(group.others[0].detail, name + ' ×1');
    assert.match(group.others[1].detail, /^local-figure-pop ×1.*2 pops omitted/);
    assert.match(group.others[1].detail, /Context only, excluded from verdict/);
    assert.deepEqual(n.evidenceEpisodes, [11, 12, 13]);
    assert.doesNotMatch(JSON.stringify(group), /private-tab/);
    assert.equal(n.loadContext, undefined);
    const task = queue([n])[0];
    assert.match(task.prompt, /Episode 13.*No retained local figure pop.*chroma-pop/);
    assert.match(task.prompt, /Episode 14.*local-figure-pop.*Context only.*peak critical/);
    assert.doesNotMatch(task.prompt, /repro-episode.mjs (11|14)\b/);
    const second = join(words, [before, { ...quiet, popsOmitted: 3, anomaliesOmitted: 1 }]);
    assert.match(second.popEvidence[0].replay, /1 alert omitted, 3 pops omitted/);
    const seen = join(words, [hit(15, 0, name), before]);
    assert.equal(seen.popEvidence[0].replay, name + ' ×1');
    assert.equal(seen.caught, 'no');
  }
});

test('a pop comparison only links relevant events on the selected action and view', () => {
  const words = 'The picture pops when I drag.';
  const near = { ...ep(10), popKinds: { 'cadence-jerk-pop': 2 }, motionModes: { 'cadence-jerk-pop': ['drag', 'coast'] } };
  const context = { ...near, id: 11, ts: ts - 25000 };
  const n = join(words, [near, context, { ...context, id: 12, act: 'wheel' },
    { ...context, id: 13, mode: 'surface' }, { ...context, id: 14, attended: false },
    { ...context, id: 15, build: 'aa00bb1' }, { ...context, id: 16, motionModes: {} }]);
  const [g] = n.popEvidence;
  assert.equal(g.replay, 'cadence-jerk-pop ×1');
  assert.deepEqual(g.others.map(x => x.id), [11]);
  assert.equal(g.others[0].detail, g.replay + ' · Context only, excluded from verdict');
  assert.deepEqual(n.evidenceEpisodes, [near.id]);
  for (const sess of ['', 'another']) {
    const quiet = join(words, [{ ...near, popKinds: {} }, { ...context, sess }]);
    assert.equal(quiet.caught, 'no', quiet.why);
    assert.deepEqual(quiet.evidenceEpisodes, [near.id]);
    assert.match(quiet.popEvidence[0].others[0].detail, /cadence-jerk-pop ×1.*excluded from verdict/);
  }
  const wheel = { ...context, id: 17, act: 'wheel', popKinds: { 'wheel-jerk-pop': 1 } };
  assert.equal(join('The picture pops with the wheel.', [near, wheel]).episodeId, 17);
  assert.equal(join(words, [wheel]).caught, 'no-telemetry');
  assert.equal(classify('The picture pops when I scroll.').actHint, 'scroll');
  assert.equal(classify('The picture pops with the wheel and when I drag.').actHint, 'scroll');
  for (const change of [{ hidden: true }, { surfaceMixed: true }, { frames: 0 }])
    assert.equal(join('The scrolls disappear.', [{ ...near, print: 'scrolls', ...change }]).popEvidence, undefined);
});

test('both walk audits report missing or gained copies to the figure and pop families', () => {
  const visualBaselines0 = visualBaselines(Array.from({ length: 25 }, (_, i) => ep(i, {
    ts: ts - i * 600_000, print: 'clocks', copyChecks: 2, unalignedChecks: 0, visibleCopyChecks: 2 })), cfg);
  for (const print of ['clocks', 'scrolls']) {
    const kind = print + '-copies';
    const e = ep(1, { print, popEvents: [{ kind, copies: 2, px: 23 }], pops: 1 });
    const counts = visualBaselines([e], cfg)[e.devKey].families;
    for (const family of ['figure', 'pops', 'any']) assert.equal(counts[family].p75, 1);
    for (const complaint of ['The ' + print + ' keep disappearing.', 'The picture pops.']) {
      const n = join(complaint, [e], { visualBaselines: visualBaselines0 });
      assert.equal(n.caught, 'yes', n.why);
      assert.ok(n.why.includes(kind));
    }
    const other = print === 'clocks' ? 'scrolls' : 'clocks';
    assert.equal(join('The ' + other + ' keep disappearing.', [e], { visualBaselines: visualBaselines0 }).caught, 'no-telemetry');
    const switched = { ...e, print: other };
    assert.equal(join('The ' + other + ' keep disappearing.', [switched], { visualBaselines: visualBaselines0 }).caught, 'no');
    assert.equal(join('In the half plane the ' + print + ' keep disappearing.', [e], { visualBaselines: visualBaselines0 }).caught, 'no-telemetry');
    for (const complaint of ['The image is clipped.', 'Names of features jump when scrolling.']) {
      assert.equal(join(complaint, [e], { visualBaselines: visualBaselines0 }).caught, 'no');
    }
  }
});

test('a settled viewport alert counts without a new frame on the same view, pane and edge', () => {
  const base = visualBaselines(Array.from({ length: 25 }, (_, i) => ep(i, { ts: ts - i * 600_000 })), cfg);
  const view = { sig: '∞*∞', chart: 'uhp', mode: 'pattern', sess: 'test-window' };
  const moving = ep(1, { ...view, primaryAction: 'wheel', ts: ts - 2000 });
  for (const edge of ['bottom', 'left', 'top', 'right']) {
    const event = { kind: 'viewport-clip', edge, pane: 'pattern', offsetPx: 26, source: 'canvas', extra: 'discard' };
    const settled = ep(2, { ...view, frames: 0, primaryAction: 'ambient', anomalies: [event] });
    const complaint = 'Scrolling in infinity star infinity half plane the ' + edge + ' part is cut off.';
    const report = list => join(complaint, list, { visualBaselines: base });
    assert.deepEqual(settled.viewportClips, [{ edge, pane: 'pattern', source: 'canvas', offsetPx: 26 }]);
    assert.deepEqual(slim(settled, cfg).viewportClips, settled.viewportClips);
    const hit = report([moving, settled]);
    assert.equal(hit.caught, 'yes', hit.why);
    assert.ok(hit.evidenceEpisodes.includes(2));
    const still = report([settled]);
    assert.equal(still.caught, 'yes');
    assert.doesNotMatch(still.why, /no episode he was there for/);
    const history = visualBaselines([settled], cfg)[settled.devKey];
    assert.equal(history.families.clip.p75, 1);
    assert.equal(history.families.ghost.n, 0);
    assert.equal(history.bar.n, 0);
    const opposite = { ...event, edge: edge === 'left' ? 'right' : 'left' };
    const two = ep(4, { ...view, frames: 0, popEvents: [event, opposite], anomalies: [event, opposite] });
    assert.match(report([moving, two]).why, /viewport-clip ×1/);
    assert.equal(two.popKinds['viewport-clip'], 2);
    assert.equal(join('The image is clipped at the ' + edge + '.', [moving, { ...settled, viewportClips: [opposite] }]).caught, 'no');
    assert.equal(report([moving, { ...settled, frames: 100 }]).caught, 'yes');
    for (const different of [{ sess: 'another-window' }, { sig: '∞∞' }, { chart: 'disc' }, { build: 'badab01' },
      { attended: false }, { hidden: true }, { sleep: true },
      { viewportClips: [{ pane: 'surface', edge }] },
      { viewportClips: [{ pane: 'pattern', edge: edge === 'left' ? 'right' : 'left' }] }]) {
      assert.equal(report([moving, { ...settled, ...different }]).caught, 'no', JSON.stringify(different));
    }
    for (const change of [{ hidden: true }, { sleep: true }, { attended: false }, { focused: false },
      { reason: 'hidden' }, { reason: 'pagehide' }, { reason: 'idle-sleep' }]) {
      assert.equal(report([{ ...settled, ...change }]).caught, 'no-telemetry', JSON.stringify(change));
    }
    assert.equal(report([{ ...settled, sig: '∞∞' }]).caught, 'no-telemetry');
    assert.equal(report([{ ...settled, chart: 'disc' }]).caught, 'no-telemetry');
    const lonePop = ep(3, { ...view, frames: 0, popEvents: [event] });
    assert.equal(report([moving, lonePop]).caught, 'yes');
  }
});

test('viewport reports distinguish overflow from a gap and measurement from missing coverage', () => {
  const view = { sig: '∞*∞', chart: 'uhp', mode: 'pattern', sess: 'test-window', primaryAction: 'wheel' };
  const event = { kind: 'viewport-clip', pane: 'pattern', edge: 'bottom', direction: 'overflow', source: 'stage',
    offsetPx: 32, topPx: -32, bottomPx: 32, rightPx: 9, tRelMs: 20 };
  const report = (edge, e) => join('In infinity star infinity half plane the ' + edge + ' part is cut off.', [e]);
  const shifted = ep(1, { ...view, anomalies: [event], popEvents: [event] });
  assert.equal(shifted.viewportClips.length, 1);
  assert.deepEqual(slim(shifted, cfg).viewportClips, shifted.viewportClips);
  assert.notEqual(report('bottom', shifted).caught, 'no');
  assert.notEqual(report('right', shifted).caught, 'no');
  assert.equal(report('top', shifted).caught, 'no');
  const gap = { ...event, direction: 'gap', bottomPx: -32, rightPx: undefined };
  const mixed = ep(2, { ...view, popEvents: [gap], anomalies: [event, gap, { ...gap, tRelMs: 800 }] });
  assert.equal(mixed.viewportClips.length, 3);
  assert.equal(report('bottom', ep(3, { ...view, anomalies: [gap] })).caught, 'no');
  const fit = ep(4, { ...view, diagnostics: { patternViewportFits: 3, surfaceViewportFits: 1 } });
  assert.equal(slim(fit, cfg).patternViewportFits, 3);
  const reading = report('bottom', fit);
  assert.equal(reading.caught, 'no');
  assert.match(reading.why, /Confirmed viewport fits in episode 4 · pattern 3/);
  assert.doesNotMatch(reading.why, /surface 1/);
  for (const count of [undefined, false, null, 0, -1]) {
    assert.match(report('bottom', ep(5, { ...view, diagnostics: { patternViewportFits: count } })).why, /No confirmed viewport fit/);
  }
});

test('settled clips are layout evidence only, even beside slow motion and other active windows', () => {
  const base = visualBaselines(Array.from({ length: 25 }, (_, i) => ep(i, { ts: ts - i * 600_000 })), cfg);
  const view = { sig: '∞*∞', chart: 'uhp', mode: 'pattern', sess: 'same-window' };
  const wheel = ep(1, { ...view, primaryAction: 'wheel', ts: ts - 2000 });
  const event = { kind: 'viewport-clip', edge: 'bottom', pane: 'pattern', offsetPx: 18 };
  const alert = ep(2, { ...view, frames: 0, primaryAction: 'ambient', anomalies: [event], stallCount: 3 });
  const unrelated = ep(3, { sig: '*732', deviceLabel: ipad, chart: 'disc', anomalies: [event] });
  const text = 'Scrolling is quite slow in infinity star infinity half plane and the bottom is cut off.';
  const report = eps => join(text, eps, { visualBaselines: base });
  for (const group of [[wheel, alert], [alert], [unrelated, alert], [wheel, { ...alert, frames: 120 }]]) {
    const read = report(group);
    assert.equal(read.caught, 'partly', read.why);
    assert.match(read.why, /viewport-clip/);
    assert.doesNotMatch(read.why, /3 stalls/);
    assert.ok(!read.evidenceEpisodes.includes(3));
  }
  const attended = { ...alert, focused: false, framed: true };
  assert.equal(report([attended]).caught, 'partly');
  assert.equal(report([{ ...wheel, min1sFps: 42 }, alert]).caught, 'yes');
});

// Both mesh detectors can report on a timer after motion stops. Cover
// Surface and split views, each alone and after a separate drawing episode.
test('settled mesh alerts stay with their own session, surface, and detector', () => {
  const base = visualBaselines(Array.from({ length: 25 }, (_, i) => ep(i, { ts: ts - i * 600_000 })), cfg);
  const cases = [
    ['faceting', 'surface-faceting', 'The blocky handle on OX.', 'surface-turn'],
    ['faceting', 'surface-faceting', 'The handle on OX is blocky.', 'surface-turn'],
    ['cutBand', 'cut-band-jagged', 'The yellow band marking the cut is a little jagged on one side.', 'cut'],
  ];
  for (const [key, kind, words, primaryAction] of cases) {
    const view = { sess: 'same-window', mode: 'surface', sig: 'o×' };
    const moving = ep(1, { ...view, primaryAction, ts: ts - 5000 });
    const alert = ep(2, { ...view, frames: 0, primaryAction: 'view', anomalies: [{kind, source: 'surface'}],
      fidGrade: 'blurry', skips: 4, stallCount: 4 });
    const report = list => join(words, list, { visualBaselines: base });
    const withDraw = report([moving, alert]);
    assert.equal(withDraw.caught, 'yes', withDraw.why);
    assert.equal(withDraw.episodeId, moving.id);
    assert.deepEqual(withDraw.evidenceEpisodes, [1, 2]);
    assert.equal(report([alert]).caught, 'yes');
    assert.equal(report([{ ...alert, focused: false, framed: true }]).caught, 'yes');
    assert.equal(report([{ ...alert, mode: 'pattern', decomposing: true }]).caught, 'yes');
    assert.equal(report([{ ...alert, mode: 'pattern' }]).caught, 'no-telemetry');
    assert.equal(join(words + ' The picture is also blurry.', [moving, alert],
      { visualBaselines: base }).caught, 'partly');
    const history = visualBaselines([alert], cfg)[alert.devKey];
    assert.equal(history.families[key].p75, 1);
    assert.equal(history.families.any.n, 0);
    assert.equal(history.bar.n, 0);
    for (const change of [{ hidden: true }, { sleep: true }, { focused: false }, { attended: false },
      { reason: 'hidden' }, { reason: 'pagehide' }, { reason: 'idle-sleep' }]) {
      assert.equal(report([{ ...alert, ...change }]).caught, 'no-telemetry', JSON.stringify(change));
    }
    for (const change of [{ sess: 'other-window' }, { sess: '' }, { chart: 'uhp' }, { sig: 'o' },
      { print: 'clocks' }, { pageKey: 'other' }, { browser: 'Safari' }, { build: 'fedcba1' },
      { anom: [cases.find(c => c[0] !== key)[1]] }]) {
      const result = report([moving, { ...alert, ...change }]);
      assert.equal(result.caught, 'no', JSON.stringify(change));
      assert.deepEqual(result.evidenceEpisodes, [1]);
    }
  }
});

// Probe totals, confirmed region alerts and GPU comparisons answer
// different questions. No clock, pop or sharpness grade is inferred.
test('window blank probes are weak evidence only for the matching blank complaint', () => {
  const base = visualBaselines(Array.from({ length: 25 }, (_, i) => ep(i, { ts: ts - i * 600_000 })), cfg);
  const words = 'There is a black screen.';
  const report = (list, text = words) => join(text, list, { visualBaselines: base });
  const seen = ep(1, { metricVersion: 2, blankFrames: 1, fidelity: { blankProbes: 7 }, sess: 'same-window' });
  assert.equal(report([seen]).caught, 'partly');
  assert.match(report([seen]).why, /1 blank reading in 7 probes/);
  assert.equal(visualBaselines([seen], cfg).m5.families.blank.p75, 0);
  assert.equal(report([seen], 'The picture pops.').caught, 'no');
  assert.equal(report([seen], 'The scrolls keep appearing and disappearing.').caught, 'no-telemetry');
  assert.equal(report([{ ...seen, print: 'scrolls' }], 'The scrolls keep appearing and disappearing.').caught, 'no');
  assert.equal(report([seen], 'During Play there is a black screen.').caught, 'no');
  assert.equal(report([seen], 'There is a black screen in the half plane.').caught, 'no-telemetry');
  assert.equal(report([seen], 'The black screen is not registered by the meter.').caught, 'no');
  const still = ep(2, { frames: 0, primaryAction: 'view', reason: 'chart', sess: 'same-window',
    blankFrames: 1, blankProbes: 1, blankFramesMode: 'window-delta' });
  const clear = { ...seen, blankFrames: 0 };
  assert.equal(report([still]).caught, 'partly');
  assert.deepEqual(report([clear, still]).evidenceEpisodes, [1, 2]);
  assert.match(report([clear, still]).why, /1 blank reading in 8 probes/);
  assert.match(report([clear]).why, /0 blank readings in 7 probes/);
  assert.match(report([{ ...clear, blankProbes: 0 }]).why, /no blank-picture probes/);
  for (const change of [{ reason: 'hidden' }, { hidden: true }, { reason: 'pagehide' },
    { attended: false }, { sess: 'other-window' }, { mode: 'surface' }, { chart: 'uhp' }]) {
    assert.equal(report([clear, { ...still, ...change }]).caught, 'no', JSON.stringify(change));
  }
  for (const raw of [{ blankFrames: 6 }, { blankProbes: 1 }, { blankFramesMode: 'cumulative', blankFrames: 4 },
    { metricVersion: 2, blankFrames: 3, blankProbes: 1 }, { metricVersion: 2, blankFrames: 1, blankProbes: 0 }]) {
    assert.equal(report([ep(3, raw)]).caught, 'no');
  }
  const region = report([{ ...clear, anom: ['partial-blank'] }]);
  assert.equal(region.caught, 'yes');
  assert.match(region.why, /partial-blank/);
});

test('missing GPU comparisons and sampled or trimmed alerts qualify an absence without inventing a hit', () => {
  const trim = { v: 1, reason: 'request', originalBytes: 128000, anomaliesDropped: 2, popsDropped: 1,
    traceDropped: 1, swipesDropped: 0, skipsDropped: 1 };
  const partial = ep(1, { anomalies: [{ kind: 'test' }, { kind: 'test' }], anomalyCount: 5,
    popEvents: [], pops: 1, diagnostics: { transportTrim: { ...trim, extra: 'discard' } },
    fidelity: { droppedComparisons: 3 } });
  assert.deepEqual(partial.transportTrim, trim);
  assert.deepEqual(slim(partial, cfg).transportTrim, trim);
  const capture = { v: 1, reason: 'capture', traceDropped: 3 };
  const capped = ep(3, { diagnostics: { transportTrim: { ...capture, extra: 'discard' } } });
  assert.deepEqual(slim(capped, cfg).transportTrim, capture);
  assert.equal(slim(partial, cfg).anomaliesOmitted, 3);
  const note = join('There is a black screen.', [partial]);
  assert.equal(note.caught, 'no');
  assert.match(note.why, /3 alerts omitted, 1 pop omitted, 3 GPU comparisons lost/);
  assert.doesNotMatch(note.why, /no blank-picture detector fired/);
  const kept = join('There is a black screen.', [{ ...partial, anom: ['blank-screen'] }]);
  assert.equal(kept.caught, 'partly');
  assert.match(kept.why, /blank-screen/);
  const inputOnly = ep(2, { transportTrim: { ...trim, anomaliesDropped: 0, popsDropped: 0 } });
  assert.doesNotMatch(join('There is a black screen.', [inputOnly]).why, /omitted|incomplete/i);
  assert.doesNotMatch(join('The handle is blocky.', [{ ...partial, mode: 'surface' }]).why, /GPU comparison|pop omitted/);
});

test('the two Safari Play reports retain their own timing, counter and detector verdict', () => {
  const words = "I'm looking at the telemetry and the 2-star 3-2 at first play, and things are definitely jumping— Significantly, but the, telemetry is not reflecting that.";
  const steps = [{ op: 'wheel', t: 6081 }, { op: 'play', t: 10369, to: 'on' }];
  const events = [{ tRelMs: 3265, n: 4 }, { tRelMs: 6081, n: 2 }, { tRelMs: 14261, n: 1 }];
  const first = { primaryAction: 'play', actions: ['play', 'wheel', 'drag'], durationMs: 15274,
    by: 'handover', frames: 910, skips: 7, pops: 0, trace: steps, skipEvents: events };
  const e = ep(15616, first);
  assert.deepEqual(e.playBoundary, { atMs: 10369, before: 6 });
  assert.deepEqual(slim(e, cfg).playBoundary, e.playBoundary);
  const note = join(words, [e]);
  assert.equal(note.caught, 'no');
  assert.equal(isDetectorNote(note), true);
  assert.match(note.why, /Episode 15616 had 7 skips and 0 pops in 910 frames/);
  assert.match(note.why, /6 before the first recorded Play start at \+10369 ms and 1 at or after/);
  assert.match(queue([note])[0].prompt, /Handover timing cannot confirm what appeared/);
  const timedStart = join(words, [{ ...e, playSubmitMs: 81, cameraResponse: { kind: 'play', actualMs: 200 } }]);
  assert.equal(timedStart.caught, 'no');
  assert.match(timedStart.why, /81 ms from Play.*earlier episode.*200 ms.*Display time unknown/);
  assert.doesNotMatch(note.why, /changed camera submission/);
  const later = ep(15647, { primaryAction: 'play', by: 'handover', frames: 615, skips: 0, pops: 0 });
  const wrong = { ...e, ts: ts - 65_000, anom: ['visual-stall'] };
  const second = join("I've turned on the spinning for the disk, things are spinning and jerking noticeably, but the skips is not being updated.", [later, wrong]);
  assert.equal(second.episodeId, 15647);
  assert.match(second.why, /Episode 15647 had 0 skips and 0 pops in 615 frames/);
  assert.doesNotMatch(second.why, /visual-stall|7 skips|10369/);
  const equal = ep(20, { ...first, trace: [{ op: 'play', t: 8000, to: 'on' }, { op: 'play', t: 6081, to: 'on' }] });
  assert.equal(equal.playBoundary.before, 4);
  const measured = { atMs: 6081, before: 4, total: 7 };
  for (const saved of [{ playBoundary: measured }, { diagnostics: { playBoundary: measured } }]) {
    const capped = ep(21, { ...first, ...saved, transportTrim: { v: 1, reason: 'request', traceDropped: 2, skipsDropped: 3 },
      trace: [], skipEvents: events.slice(0, 1) });
    assert.deepEqual(capped.playBoundary, measured);
    assert.deepEqual(slim(capped, cfg).playBoundary, measured);
  }
  for (const bad of [{ before: undefined }, { before: -1 }, { before: 8 }, { total: 6 }, { atMs: 16000 }])
    assert.equal(ep(21, { ...first, diagnostics: { playBoundary: { ...measured, ...bad } } }).playBoundary, undefined);
  for (const patch of [{ skipEvents: events.slice(0, 2) }, { skipEvents: [{ n: 7, tRelMs: 18000 }] },
    { skipEvents: [{ n: 7, tRelMs: null }] }, { skipEvents: [{ tRelMs: 500, refreshes: 7 }] },
    { transportTrim: { v: 1, reason: 'capture', traceDropped: 1 } }, { trace: [{ op: 'play', t: 200, to: 'off' }] }])
    assert.equal(ep(17, { ...first, ...patch }).playBoundary, undefined);
});

test('an unplaced skip group leaves the first Play start known and the split unknown', () => {
  const boundary = { atMs: 100, before: null, total: 2 };
  const gesture = { action: 'play', matches: e => e.act === 'play' };
  for (const saved of [{ playBoundary: boundary }, { diagnostics: { playBoundary: boundary } }]) {
    const e = ep(71, { primaryAction: 'play', actions: ['play'], skips: 2, ...saved,
      // Formatted rows may look complete after the producer clamped a timestamp.
      trace: [{ op: 'play', to: 'on', t: 100 }], skipEvents: [{ tRelMs: 0, n: 2 }] });
    assert.deepEqual(e.playBoundary, boundary);
    assert.deepEqual(slim(e, cfg).playBoundary, boundary);
    const n = join('The picture jumps during Play.', [e]);
    assert.match(n.why, /start at \+100 ms.*Skip timing relative to that start is unknown/);
    assert.doesNotMatch(n.why, /null|at or after/);
    const timing = row => returnMeasurement(n, e, [row], gesture);
    assert.equal(timing(e).label, 'Play timing');
    assert.equal(timing(e).episodeId, null);
    const hold = timing({ ...e, playHold: { durationMs: 123, heldFrames: 7 } });
    assert.match(hold.detail, /123 ms/);
    assert.doesNotMatch(hold.detail, /null|at or after/);
  }
});

test('a generic Play jump follows camera evidence even when the companion pop was suppressed', () => {
  const note = 'The picture jumps during Play.';
  const play = more => ep(4, { primaryAction: 'play', actions: ['play', 'wheel'], ...more });
  const cadence = { kind: 'motion-cadence-jerk', mode: 'play' };
  const camera = play({ anomalies: [cadence] });
  assert.equal(join(note, [camera]).caught, 'yes');
  const charged = join(note, [play({ skips: 2, causes: { 'play-cadence': 1, clock: 1 } })]);
  assert.equal(charged.caught, 'partly');
  assert.match(charged.why, /attributed 1 skip to Play cadence/);
  assert.equal(queue([charged])[0].kind, 'timing');
  assert.equal(join(note, [play({ skips: 2, causes: { 'drag-cadence': 2 } })]).caught, 'no');
  const held = join(note, [play({ skips: 0, presentation: { pairs: 30, held: 2 } })]);
  assert.equal(held.caught, 'partly');
  assert.equal(queue([held])[0].kind, 'timing');
  const paired = join(note, [play({ anomalies: [cadence], popEvents: [{ kind: 'cadence-jerk-pop', mode: 'play' }] })]);
  assert.match(paired.why, /motion-cadence-jerk/);
  assert.doesNotMatch(paired.why, /cadence-jerk-pop/);
  const hold = { kind: 'visual-stall', mode: 'play', heldFrames: 4, durationMs: 67 };
  const hit = play({ anomalies: [hold, { ...hold, heldFrames: 3, durationMs: 50 }, { ...hold, durationMs: 500, mode: 'coast' }],
    skipMeter: { mode: 'on', account: 12, canvas: 10, writes: 3, maxWaitMs: 121, pendingMs: 74 } });
  assert.deepEqual(slim(hit, cfg).playHold, { durationMs: 67, heldFrames: 4 });
  const missed = join(note + ' The meter missed it.', [hit]);
  assert.equal(missed.caught, 'no');
  assert.match(missed.why, /visual-stall.*67 ms over 4 frames.*canvas 10/);
  for (const other of [play({ popEvents: [{ kind: 'quality-switch' }] }),
    play({ anomalies: [{ ...cadence, mode: 'coast' }] }), play({ anomalies: [{ ...cadence, mode: null }] }),
    { ...hit, hidden: true }, { ...hit, focused: false }, { ...hit, ts: ts - 32_000 }, { ...hit, act: 'wheel' }]) {
    const n = join(note, [other]);
    assert.ok(['no', 'no-telemetry'].includes(n.caught), n.why);
    assert.doesNotMatch(n.why, /visual-stall|67 ms over|canvas 10/);
  }
  for (const other of ['The scrolls are jumping during Play.', 'The picture pops during Play.'])
    assert.doesNotMatch(join(other, [hit]).why, /67 ms over|Play camera/);
});

test('mixed motion keeps camera holds and cadence on the gesture that produced them', () => {
  const base = visualBaselines(Array.from({ length: 25 }, (_, i) => ep(i, { ts: ts - i * 600_000 })), cfg);
  const mixed = extra => ep(1, { primaryAction: 'play', actions: ['play', 'wheel', 'drag', 'turn', 'zoom'], ...extra });
  const report = (words, e) => join(words, [e], { visualBaselines: base });
  const play = mixed({ anomalies: [{ kind: 'visual-stall', mode: 'play' }] });
  for (const words of ['It jumps during Play.', 'Play stutters.', 'It jumps on screen.']) {
    assert.equal(report(words, play).caught, 'yes', words);
  }
  for (const words of ['It jumps while I scroll.', 'It stutters while rotating.', 'It stutters when I zoom.']) {
    assert.equal(report(words, play).caught, 'no', words);
    assert.equal(report(words, mixed({ anom: ['visual-stall'] })).caught, 'no', words);
  }
  const cadence = mode => ({ kind: 'motion-cadence-jerk', mode });
  const coast = mixed({ anomalies: [cadence('coast'), cadence('slide')] });
  assert.equal(report('Play stutters.', coast).caught, 'no');
  assert.equal(report('Scrolling stutters.', coast).caught, 'yes');
  assert.equal(report('Play stutters.', mixed({ anomalies: [cadence('play'), cadence('coast')] })).caught, 'yes');
  assert.deepEqual(slim(coast, cfg).motionModes, { 'motion-cadence-jerk': ['coast', 'slide'] });
  const pop = mode => ({ kind: 'cadence-jerk-pop', mode });
  const coastOnly = mixed({ popEvents: [pop('coast')] });
  assert.equal(report('It jumps during Play.', coastOnly).caught, 'no');
  const both = mixed({ popEvents: [pop('play'), pop('coast')] });
  assert.match(report('It jumps during Play.', both).why, /cadence-jerk-pop ×1/);
  assert.equal(both.popKinds['cadence-jerk-pop'], 2, 'the raw count stays intact');
});

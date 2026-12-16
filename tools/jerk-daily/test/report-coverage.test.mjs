// Sweep the report classes, the named-meter boundary and the selected
// episode constraints independently of whether a visit fired any alert.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { reportCoverage } from '../lib/report-coverage.mjs';
import { joinNotes } from '../lib/notes.mjs';
import { fixQueue, fixQueueMarkdown, queueReadings } from '../lib/score.mjs';
import { loadConfig } from '../lib/day.mjs';

const config = loadConfig(undefined, null);
const date = '2026-12-14', ts = Date.parse(date + 'T18:00:00Z');
const view = { sig: '642', print: 'jets', chart: 'disc' };
const e = { ...view, id: 1, ts, build: '010203a', devKey: 'ipad', devModel: 'M4', browser: 'Chrome',
  frames: 50, app: 'orbiflow', attended: true, act: 'drag', skips: 7, sess: 'private-session',
  url: 'https://example.com/private-link', loadContext: { v: 1, cpuStatus: 'observed', cpuPeak: 'serious' } };
const n = { id: 'n-1214-143224', ts, devKey: 'ipad', devModel: 'M4', browser: 'Chrome', viewParts: view,
  build: e.build, hints: { act: 'pointer' }, episodeId: 1, episodeTs: ts, category: 'jerk', caught: 'no',
  symptoms: ['pointer', 'slow', 'request', 'missed-by-meter'], text: "My mouse is slow. Telemetry isn't showing it." };
const coverage = (notes, episodes = [e], rows = []) => reportCoverage(date, notes, episodes, { rows }, config);
const row = (change = {}, note = {}) => coverage([{ ...n, ...note }], [{ ...e, ...change }]).rows[0];

test('coverage keeps distinct same-second and numeric IDs even without a meter row', () => {
  const ids = ['', 'b', 'c', 'z', '-12'].map(s => n.id + s);
  const invalid = [n.id + 'bb', n.id + 'B', n.id + '-2b', n.id + ' ', [n.id + 'd'], null];
  const notes = [...ids, ids[1], ...invalid].map(id => ({ ...n, id }));
  const c = coverage(notes, [], [{ date, id: ids[1], outcome: 'miss', basis: 'explicit' }]);
  assert.deepEqual([c.total, c.represented, c.unscored], [5, 1, 4]);
  assert.deepEqual(c.rows.map(r => r.id), ids.filter(id => id !== ids[1]));
});

test('one report per ID across dates, multiple meters, unknowns and separate reports of missed events', () => {
  const second = { ...n, id: 'n-1214-143225', category: 'visual', symptoms: ['ghosting'] };
  const third = { ...n, id: 'n-1214-143226' };
  const rows = [{ id: n.id, date, basis: 'explicit', outcome: 'miss' },
    { id: n.id, date, basis: 'telemetry', outcome: 'hit' },
    { id: second.id, date, outcome: 'unknown' }, { id: third.id, date: '2026-12-13' }];
  const c = coverage([n, n, second, third], [e], rows);
  assert.deepEqual([c.total, c.represented, c.unscored, c.rows.length], [3, 2, 1, 1]);
  assert.equal(c.rows[0].id, third.id);
  assert.equal(c.rows[0].reported, true);
  const [separate] = coverage([n], [e], rows.slice(1)).rows;
  assert.equal(separate.covered && separate.reported, true);
  for (const patch of [{ category: 'ui' }, { category: 'feature' }, { request: true },
    { symptoms: ['retracted'] }, { symptoms: ['asks-for-a-test'] }])
    assert.equal(coverage([{ ...n, ...patch }]).total, 0);
  for (const patch of [{ text: 'Oh, now it’s reflected' }, { symptoms: ['meter-ui'] },
    { symptoms: ['meter-false-alarm'] }]) assert.equal(row({}, { ...patch, detectorBug: true }).reported, false);
});

test('mouse input, Play boundary and fixed-camera motion each need their own evidence', () => {
  const drag = { dragSubmitMs: { mouse: 190 } };
  const mouse = r => r.checks.find(c => c.label === 'mouse drag timing').detail;
  const missing = row(drag);
  assert.equal(missing.episodeId, 1);
  assert.equal(missing.cpuPeak, 'serious');
  assert.equal(mouse(missing), null);
  assert.equal(mouse(row({ ...drag, dragInputs: ['touch'] })), null);
  assert.equal(mouse(row({ ...drag, dragResponseOnlyMs: { mouse: 35 } })), null);
  assert.match(mouse(row({ ...drag, dragInputs: ['mouse'] })), /190 ms/);
  const play = row({ act: 'play', devKey: 'other', browser: 'Safari', playBoundary: { before: 6, atMs: 44 } },
    { text: 'The first Play jumps', category: 'visual', hints: { act: 'play' }, symptoms: ['jumps', 'missed-by-meter'],
      inferred: true, devKey: 'm5', browser: 'Safari' });
  assert.match(play.checks.find(m => m.label === 'Play timing').detail, /6 skips before.*1 at or after/);
  assert.equal(play.checks.find(m => m.label === 'visible skip counter').detail, null);
  const fluid = row({ act: 'wheel' }, { text: 'The fluid is very slow', hints: { act: 'scroll' },
    symptoms: ['simulation-speed', 'slow', 'missed-by-meter'] });
  assert.deepEqual(fluid.checks, [{ label: 'fixed-camera Jets motion', detail: null }]);
  assert.doesNotMatch(JSON.stringify([missing, play, fluid]), /private-|My mouse|example\.com|fluid is/);
});

test('Play submission is timing evidence even without a detected hold or a known skip split', () => {
  const note = { text: 'The first Play jumps', category: 'visual', hints: { act: 'play' }, symptoms: ['jumps', 'missed-by-meter'] };
  const report = row({ act: 'play', playSubmitMs: 81, visiblePanes: 'unknown',
    cameraResponse: { kind: 'play', actualMs: 200 } }, note);
  const detail = label => report.checks.find(m => m.label === label).detail;
  assert.equal(detail('Play timing'), null);
  assert.match(detail('Play start to camera submission'), /81 ms.*visibility unconfirmed.*Display time unknown/);
  assert.match(detail('Play submission across recordings'), /earlier episode.*200 ms.*CPU pressure applies only to this episode/);
  assert.equal(detail('visible skip counter'), null);
});

test('an attended receipt without the requested gesture can show timing only for earlier input', () => {
  const note = { text: 'The first Play jumps', category: 'visual', hints: { act: 'play' }, symptoms: ['jumps', 'missed-by-meter'] };
  const base = { act: 'ambient', playSubmitMs: 91, playHold: { durationMs: 900 },
    cameraResponse: { kind: 'play', actualMs: 200 }, presentation: { pairs: 5, held: 1, lost: 0 } };
  for (const frames of [0, 40]) for (const pending of [true, false]) {
    const skipMeter = { mode: 'on', account: 8, writes: 0,
      ...(pending ? { pendingFromEarlier: true, pendingMs: 125 } : { carriedWaitMs: 150 }) };
    const e = { ...base, frames, skipMeter };
    const result = row(e, note);
    assert.equal(result.reason, 'Response timing only. Gesture unconfirmed');
    assert.equal(result.episodeId, undefined);
    assert.equal(result.cpuPeak, undefined);
    const details = result.checks.filter(c => c.detail);
    assert.equal(details.length, 2);
    assert.match(details[0].detail, pending ? /already pending.*125 ms/ : /ended here after 150 ms/);
    assert.match(details[1].detail, /earlier episode.*200 ms/);
    for (const patch of [{ build: 'abc1234' }, { devModel: 'M1' }, { focused: false }, { attended: false },
      { hidden: true }, { sig: '3333' }, { surfaceMixed: true }, { reason: 'pagehide' },
      { cameraResponse: { kind: 'play', actualMs: -1 }, skipMeter: { ...skipMeter, account: -1 } }])
      assert.ok(row({ ...e, ...patch }, note).checks.every(c => !c.detail));
    const mouse = row({ ...e, dragResponseOnlyMs: { mouse: 135 }, dragResponseOnlyDispatchMs: { mouse: 12 } },
      { text: 'Moving the picture with my mouse is slow.' });
    assert.match(mouse.checks.find(c => c.detail)?.detail ?? '', /12 ms to dispatch, 123 ms after dispatch.*No new movement/);
    assert.equal(mouse.episodeId, undefined);
    assert.equal(mouse.cpuPeak, undefined);
  }
});

test('the iPad join keeps a timing receipt separate from matching the missing gesture', () => {
  const observed = { ...e, act: 'ambient', frames: 0, host: 'github-pages', focused: true, skips: 0, pops: 0,
    dragResponseOnlyMs: { mouse: 80 }, cameraResponse: { kind: 'play', actualMs: 125 } };
  const join = (words, episodes) => joinNotes([{ id: n.id, ts, text: 'Feedback for Orbiflow. On my iPad. ' + words }],
    episodes, config, { block: false })[0];
  for (const devModel of ['M4', 'M1']) {
    const rec = { ...observed, devModel };
    const play = join("The first Play jumps and the skip meter didn't show it.", [rec]);
    assert.equal(play.devModel, devModel);
    assert.match(play.why, /cannot confirm a new Play gesture/);
    const [r] = coverage([play], [rec]).rows;
    assert.equal(r.reason, 'Response timing only. Gesture unconfirmed');
    assert.match(r.checks.find(c => c.detail)?.detail || '', /earlier episode.*125 ms/);
    assert.equal(r.episodeId, undefined);
    assert.equal(r.cpuPeak, undefined);
    const mouse = (...rows) => join('Moving the picture with my mouse is slow.', rows);
    const context = mouse(rec);
    assert.ok(context.why.includes(devModel + ' iPad measured a mouse response'));
    assert.match(context.why, /80 ms.*no new movement/);
    assert.equal(context.episodeId, undefined);
    assert.equal(context.loadContext, undefined);
    for (const rows of [[{ ...rec, ts: ts - 5100 }], [{ ...rec, hidden: true }], [rec, { ...rec, id: 2 }],
      [{ ...rec, visiblePanes: 'surface' }], [{ ...rec, dragResponseOnlyMs: { touch: 80 } }]])
      assert.doesNotMatch(mouse(...rows).why, /80 ms/);
  }
});

test('an explicit meter miss still needs the matched original measurements in every queue output', () => {
  const original = { ...n, view: '642 · jets · disc' };
  const other = { ...original, id: 'n-1214-143225', episodeId: 2 };
  const items = [original, other];
  const s = { date, devices: {}, notes: { items }, verdicts: { rows: items.map(({ id, episodeId }) =>
    ({ id, date, episodeId, meter: 'skips', outcome: 'miss', basis: 'explicit' })) } };
  const queue = fixQueue(s, config);
  const measured = { ...e, dragInputs: ['mouse'], dragSubmitMs: { mouse: 190 }, dragDispatchMs: { mouse: 30 } };
  const unrelated = { ...measured, id: 2, devModel: 'M1' };
  s.reportCoverage = reportCoverage(date, items, [measured, unrelated], s.verdicts, config, queue);
  const c = s.reportCoverage;
  assert.deepEqual([c.total, c.represented, c.unscored, c.rows.length, c.queueOnly.length], [2, 2, 0, 0, 2]);
  s.fixQueue = fixQueue(s, config);
  const f = s.fixQueue[0];
  assert.deepEqual(f.noteIds, queue[0].noteIds);
  const [accepted, rejected] = queueReadings(s, f);
  assert.equal(accepted.episodeId, 1);
  assert.match(accepted.lines.join(' '), /30 ms to dispatch, 160 ms after dispatch/);
  assert.equal(rejected.episodeId, undefined);
  assert.match(rejected.lines.join(' '), /Device mismatch/);
  assert.doesNotMatch(rejected.lines.join(' '), /190 ms|30 ms/);
  for (const text of [f.prompt, fixQueueMarkdown(s)]) {
    assert.match(text, /Original measurements for n-1214-143224 · Episode 1/);
    assert.match(text, /skips · miss \(reported\)/);
    assert.match(text, /No reading for mouse drag timing/);
    assert.match(text, /Device mismatch/);
    assert.match(text, /Repeat the reported pointer movement/);
  }
  assert.deepEqual(queueReadings({ ...s, date: '2026-12-15' }, f), []);
});

test('stationary Jets on the named view can measure the fluid without confirming a scroll', () => {
  const jetMotion = JSON.parse(readFileSync(new URL('../fixtures/jet-motion.json', import.meta.url)));
  const complaint = { text: 'The Jets are very slow. The scrolling is fast.',
    hints: { act: 'scroll' }, symptoms: ['simulation-speed', 'slow', 'missed-by-meter'] };
  const still = { jetMotion, zoom: 1, act: 'ambient' };
  const measured = row(still, complaint);
  assert.match(measured.reason, /Gesture unconfirmed/);
  assert.match(measured.checks[0].detail, /dye 12.5 CSS px/);
  assert.equal(measured.episodeId, undefined);
  assert.equal(measured.cpuPeak, undefined);
  for (const patch of [{ jetsZoomChanged: true }, { acts: ['visc'] }, { frames: 0 }, { hidden: true },
    { reason: 'idle' }, { build: 'abcdef0' }, { devModel: 'M1' }, { jetMotion: { ...jetMotion, fixedFrames: 0 } }])
    assert.equal(row({ ...still, ...patch }, complaint).checks[0].detail, null);
});

test('a mouse submission without movement is separate from any measured mouse drag', () => {
  const detail = (r, label) => r.checks.find(m => m.label === label)?.detail;
  const receipt = r => detail(r, 'mouse response without movement');
  for (const ms of [0, 90]) {
    const response = { dragResponseOnlyMs: { mouse: ms, touch: 150 } };
    const r = row(response);
    assert.equal(detail(r, 'mouse drag timing'), null);
    assert.ok(receipt(r).includes(ms + ' ms to submission (timing origin unknown)'));
    assert.match(receipt(r), /No new movement.*display time unknown/);
    assert.doesNotMatch(JSON.stringify(r), /touch|150 ms/);
    const both = row({ ...response, dragInputs: ['mouse'], dragSubmitMs: { mouse: 42 } });
    assert.equal(receipt(both), receipt(r));
    assert.match(detail(both, 'mouse drag timing'), /42 ms/);
    for (const patch of [{ hidden: true }, { ts: ts + 1 }, { id: 2 }, { browser: 'Safari' },
      { dragResponseOnlyMs: { touch: 150 } }, { dragResponseOnlyMs: { mouse: -1 } }])
      assert.equal(receipt(row({ ...response, ...patch })), undefined);
  }
});

test('an iPad note keeps the model of a verified settled measurement without inferring motion', () => {
  const clip = { sig: '∞*∞', chart: 'uhp', mode: 'pattern', anom: ['viewport-clip'],
    viewportClips: [{ pane: 'pattern', edge: 'bottom', bottomPx: 21, offsetPx: 21 }] };
  const cut = { sig: 'o**', print: 'chain', mode: 'surface', decomposing: true,
    url: 'k=o**&print=chain&s=aA&tab=surface',
    cutBands: { checked: 2, jagged: 1, handleEnds: 2, jaggedEnds: 1, maxPx: 0.37, selection: 'aA' } };
  for (const [patch, words, detail] of [
    [clip, 'Scrolling is quite slow in infinity star infinity half plane and the bottom is cut off.', /clipping reported for this pane.*bottom 21 CSS px/],
    [cut, 'When I highlight the handle, the yellow band marking the cut is jagged on the inside edge.', /sampled s=aA/],
  ]) {
    const note = { id: n.id, ts, text: 'Feedback for Orbiflow. On my iPad. ' + words };
    const join = visit => joinNotes([note], [visit], config, { block: false })[0];
    const settled = { ...e, ...patch, host: 'github-pages', frames: 0, skips: 0, pops: 0, act: 'ambient', focused: true };
    for (const devModel of ['M1', 'M4']) {
      const visit = { ...settled, devModel };
      const joined = join(visit);
      assert.equal(joined.devModel, devModel, joined.why);
      const [r] = coverage([joined], [visit]).rows;
      assert.equal(r.reason, 'Settled measurement only. Gesture unconfirmed');
      assert.match(r.checks.find(x => x.detail)?.detail ?? '', detail);
      assert.equal(r.cpuPeak, undefined);
      assert.equal(r.episodeId, undefined);
      if (patch === clip) {
        const wrongEdge = { ...visit, viewportClips: [{ pane: 'pattern', edge: 'top', topPx: 21, offsetPx: 21 }] };
        assert.ok(coverage([joined], [wrongEdge]).rows[0].checks.every(x => !x.detail));
      }
    }
    const unknown = { ...settled, devModel: null };
    assert.equal(coverage([join(unknown)], [unknown]).rows[0].reason, 'iPad model unconfirmed');
    assert.equal(join({ ...settled, hidden: true }).devModel, undefined);
  }
});

test('a settled Cut keeps the sampled selection while leaving a missing gesture unmeasured', () => {
  const view = { sig: 'o**', print: 'chain', chart: 'disc' };
  const drawing = { mode: 'surface', decomposing: true, url: 'k=o**&print=chain&s=aA&tab=surface' };
  const note = { ...drawing, viewParts: view, category: 'visual', hints: { act: 'cut' }, symptoms: ['cut-band', 'ghosting'],
    text: 'When I highlight the handle, the yellow band marking the cut is jagged on the inside edge.' };
  const band = { checked: 2, handleEnds: 2, jagged: 1, jaggedEnds: 1, maxPx: 0.37, selection: 'aA' };
  const settled = { ...drawing, ...view, frames: 0, act: 'ambient', cutBands: band, anom: ['severe-ghosting'] };
  const details = r => r.checks.filter(m => m.detail).map(m => m.detail);
  for (const act of ['ambient', 'view', 'load']) {
    const r = row({ ...settled, act }, note);
    assert.match(r.reason, /Gesture unconfirmed/);
    assert.equal(r.episodeId, undefined);
    assert.equal(r.cpuPeak, undefined);
    assert.equal(details(r).length, 1);
    assert.match(details(r)[0], /handle ends 1\/2.*sampled s=aA/);
  }
  for (const patch of [{ cutBands: { ...band, selection: 'bB' } }, { cutBands: { ...band, selection: null } },
    { cutBands: null }, { act: 'drag' }, { hidden: true }, { attended: false }, { build: 'abcd012' },
    { surfaceMixed: true }, { devModel: 'M1' }, { frames: 50 }])
    assert.deepEqual(details(row({ ...settled, ...patch }, note)), [], JSON.stringify(patch));
});

test('a settled clipping alert requires the named pane and edge without borrowing movement', () => {
  const view = { sig: '∞*∞', print: 'jets', chart: 'uhp' };
  const note = { viewParts: view, hints: { act: 'scroll' }, symptoms: ['slow', 'clipped'],
    text: 'Scrolling is quite slow in infinity star infinity half plane and the bottom is cut off.' };
  const clip = { pane: 'pattern', edge: 'bottom', bottomPx: 21 };
  const settled = { ...view, frames: 0, act: 'ambient', mode: 'pattern', anom: ['viewport-clip'],
    viewportClips: [clip], patternViewportFits: 1, presentation: { pairs: 2, held: 2, lost: 0 } };
  const r = row(settled, note);
  assert.match(r.reason, /Gesture unconfirmed/);
  assert.equal(r.episodeId, undefined);
  assert.equal(r.cpuPeak, undefined);
  assert.deepEqual(r.checks.filter(x => x.detail).map(x => x.label), ['pattern viewport']);
  for (const patch of [{ viewportClips: [] }, { viewportClips: [{ ...clip, pane: 'surface' }] },
    { viewportClips: [{ edge: 'top', pane: 'pattern' }] }, { viewportClips: [{ ...clip, bottomPx: -21 }] },
    { hidden: true }, { focused: false }, { devKey: 'm5' }, { id: 2 }, { ts: ts - 30001 }])
    assert.ok(row({ ...settled, ...patch }, note).checks.every(x => !x.detail), JSON.stringify(patch));
});

test('missing or mismatched evidence cannot carry another episode or its pressure', () => {
  for (const change of [{ id: 2 }, { sig: '222' }, { print: 'scrolls' }, { chart: 'uhp' }, { hidden: true },
    { sleep: true }, { focused: false }, { attended: false }, { frames: 0 }, { surfaceMixed: true },
    { devModel: 'M1' }, { devKey: 'other' }, { browser: 'Safari' }, { build: 'abcdefa' }, { ts: ts + 1 },
    { host: 'local' }, { app: 'unrelated' }, { reason: 'pagehide' }, { producer: 'lab' }]) {
    const r = row(change);
    assert.ok(r.reason);
    assert.equal(r.episodeId, undefined, JSON.stringify(change));
    assert.equal(r.cpuPeak, undefined);
    assert.ok(r.checks.every(m => m.detail === null));
  }
  for (const patch of [{ ts: ts + 30001 }, { afterReach: true }, { devModel: null }, { surfaceMixed: true },
    { caught: 'no-telemetry' }, { viewParts: {} }, { episodeId: null, nearbyEpisode: e }])
    assert.equal(row({}, patch).episodeId, undefined);
  assert.equal(row({ loadContext: { cpuPeak: 'critical' } }).cpuPeak, null);
  assert.equal(row({ loadContext: { ...e.loadContext, cpuPeak: 'nominal' } }).cpuPeak, 'nominal');
  assert.equal(row({}, { ts: ts + 30001 }).reason, 'Outside the 30-second window');
  assert.equal(row({}, { episodeId: null, nearbyEpisode: e }).reason, 'Only a nearby visit');
  assert.equal(row({ act: 'play' }, { text: 'It is slow when I drag the picture' }).reason, 'Gesture mismatch');
  assert.equal(row({ focused: false, framed: true }).episodeId, 1);
});

test('an active exit can be inspected but cannot supply missing counter timing', () => {
  const exit = { hand: true, hidden: true, reason: 'hidden', tailSkips: 1, focused: false };
  const r = row(exit, { text: 'I see jerkiness. The meter missed it.', symptoms: ['jerk', 'missed-by-meter'] });
  assert.deepEqual(r.exit, { id: 1, ts, excluded: 1 });
  assert.equal(r.episodeId, undefined);
  assert.equal(r.cpuPeak, undefined);
  assert.ok(r.checks.some(x => x.label === 'visible skip counter' && !x.detail));
  for (const patch of [{ devModel: 'M1' }, { hand: false }, { frames: 0 }, { reason: 'idle' }, { build: 'deadbee' }])
    assert.equal(row({ ...exit, ...patch }).exit, undefined);
});

test('a hidden flush preserves only an earlier attended handle alarm, never a measured return', () => {
  const figure = { mode: 'surface', surfaceView: 'figure' };
  const note = { ...figure, text: 'The handle looks blocky.', category: 'visual',
    hints: {}, symptoms: ['faceting', 'ghosting'] };
  const flush = { ...figure, act: 'surface-turn', hidden: true, reason: 'hidden', hand: true,
    anom: ['surface-faceting', 'ghosts'], facetPeakPx: 3.74, ghostFrames: 4, ghostSamples: 10 };
  const r = row(flush, note);
  assert.deepEqual(r.checks.filter(x => x.detail).map(x => x.detail), ['Handle outline short by 3.74 CSS px before the page hid']);
  assert.equal(r.reason, 'Visit ended hidden');
  assert.equal(r.episodeId, undefined);
  assert.equal(r.cpuPeak, undefined);
  for (const change of [{ anom: [] }, { frames: 0 }, { act: 'load', hand: false }, { attended: false },
    { surfaceView: 'boy' }, { print: 'clocks' }, { build: 'abc0123' }, { surfaceMixed: true },
    { host: 'local' }, { devModel: 'M1' }, { reason: 'idle-sleep' }]) {
    const rejected = row({ ...flush, ...change }, note);
    assert.ok(rejected.checks.every(x => !x.detail), JSON.stringify(change));
  }
});

test('a general artifact keeps the selected Pixel zoom alert with its own blank probes', () => {
  const view = { sig: '*642', print: 'clocks', chart: 'uhp' };
  const note = { ...n, category: 'visual', id: 'n-1214-212004', devKey: 'pixel10', devModel: null,
    text: "After zooming in on Star-642 and scrolling, I'm getting some significant visual artifacts.",
    caught: 'partly', symptoms: ['artifacts'], hints: { act: 'zoom' }, viewParts: view, episodeId: 18220 };
  const visit = { ...e, ...view, devKey: 'pixel10', devModel: null, id: 18220, acts: ['drag', 'zoom-pinch', 'turn'], zoom: 32,
    anom: ['content-vanished'], blankFramesMode: 'window-delta', blankFrames: 2, blankProbes: 21 };
  const nearby = { ...visit, id: 18219, anom: ['center-seam'] };
  const report = changes => coverage([note], [nearby, { ...visit, ...changes }]).rows[0];
  const hit = report({});
  assert.equal(hit.episodeId, 18220, hit.reason);
  assert.equal(hit.checks.length, 1);
  assert.equal(hit.checks[0].label, 'visual artifact alerts');
  assert.match(hit.checks[0].detail, /content-vanished .*2 blank readings in 21 probes.*partial evidence/i);
  assert.doesNotMatch(hit.checks[0].detail, /seam/);
  for (const change of [{ acts: ['drag'] }, { hidden: true }, { anom: [] }, { build: 'aaa1111' },
    { ts: ts - 60_000 }, { print: 'jets' }, { focused: false }])
    assert.equal(report(change).checks[0].detail, null);
});

test('a meter result keeps original checks even outside the ranked queue', () => {
  const ids = ['090952', '141228', '155443', '163957', '210921'].map(t => 'n-1214-' + t);
  const notes = ids.map((id, i) => ({ ...n, id, hints: {}, symptoms: ['jerk'], text: 'Seeing jitter.',
    ...(i === 0 && { episodeId: null, caught: 'no-telemetry', nearbyEpisode: e }) }));
  const rows = notes.map(({ id }, i) => ({ date, id, meter: 'skips', outcome: ['unknown', 'miss', 'hit', 'quiet', 'overcount'][i] }));
  rows.push({ ...rows[2], meter: 'ghosts', outcome: 'unknown' });
  const c = reportCoverage(date, [...notes, notes[0]], [e], { rows }, config, [{ noteIds: [ids[1]] }]);
  assert.deepEqual([c.total, c.represented, c.unscored, c.rows.length], [5, 5, 0, 0]);
  assert.deepEqual(c.queueOnly.map(r => r.id), [ids[1]]);
  assert.deepEqual(c.meterRows.map(r => r.id), [ids[0], ...ids.slice(2)]);
  const [unmatched, matched] = c.meterRows;
  assert.equal(unmatched.reason, 'Only a nearby visit');
  assert.equal(unmatched.episodeId, undefined);
  assert.equal(unmatched.cpuPeak, undefined);
  assert.ok(unmatched.checks.some(x => !x.detail));
  assert.equal(matched.episodeId, e.id);
  assert.equal(matched.cpuPeak, 'serious');
  assert.equal(queueReadings({ date, notes: { items: notes }, reportCoverage: c }, { noteIds: [matched.id] })[0].episodeId, e.id);
  assert.doesNotMatch(JSON.stringify(c), /private-link|private-session/);
});

test('a repeated episode ID cannot supply a reading even when one copy fits', () => {
  const bad = { ...e, sig: '333' };
  for (const eps of [[bad, e], [e, bad]]) {
    const [r] = coverage([n], eps).rows;
    assert.equal(r.reason, 'Several recordings share the episode ID');
    assert.equal(r.episodeId, undefined);
    assert.equal(r.cpuPeak, undefined);
    assert.ok(r.checks.every(m => !m.detail));
  }
});

test('the final grade in a changing zoom is distinct from a same-scale blur comparison', () => {
  const note = { text: 'The middle looks blurry.', category: 'visual', hints: {}, symptoms: ['blurry'] };
  const sample = { zoom: 2.59, jetsZoomChanged: true };
  for (const fidGrade of ['sharp', 'soft', 'blurry']) {
    const r = row({ ...sample, fidGrade }, note);
    assert.equal(r.checks.find(m => m.label === 'blur detector').detail, null);
    assert.ok(r.checks.some(m => m.detail?.includes('bar read ' + fidGrade + '. Zoom changed')));
    const stable = row({ zoom: 2.59, fidGrade }, note);
    assert.equal(stable.checks.some(m => m.label.startsWith('Sharpness at')), false);
  }
  for (const patch of [{ fidWorst: 'blurry' }, { focused: false, fidGrade: 'blurry' },
    { frames: 0, fidGrade: 'blurry' }, { build: 'bbcc001', fidGrade: 'sharp' }]) {
    assert.ok(row({ ...sample, ...patch }, note).checks.every(m => !m.detail));
  }
});

test('a reported overcount keeps the counted total separate from browser timestamp coverage', () => {
  const note = { text: 'The meter counted too many skips.', symptoms: ['meter-overcount', 'skips'], hints: {} };
  const count = patch => row(patch, note).checks.find(m => m.label === 'Skip count for the whole recording');
  assert.match(count({ skips: 18, frames: 246 }).detail, /18 counted in 246 frames.*unknown/);
  assert.match(count({ skips: 7, tailSkips: 3 }).detail, /4 counted/);
  assert.match(count({ skips: 0 }).detail, /0 counted/);
  for (const patch of [{ hidden: true }, { frames: 0 }, { skips: null }, { skips: -1 }, { skips: 2.1 }])
    assert.equal(count(patch), undefined);
});

// All alert families, duplicate and overlapping records, quiet measurements,
// observer boundaries and the private inspector links. Synthetic data only.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createSkipMeterAudit } from '../../../src/skip-meter-audit.js';
import { dayBounds, loadConfig } from '../lib/day.mjs';
import { renderPage } from '../lib/page.mjs';
import { VISUAL_FAMILIES } from '../lib/notes.mjs';
import { visualAlerts } from '../lib/visual-alerts.mjs';

const config = loadConfig(undefined, null);
const date = '2026-12-14';
const { fromMs, toMs } = dayBounds(date, config);
const ep = { id: 1, ts: fromMs, build: 'abcdef1', app: 'orbiflow', host: 'github-pages', pageKey: 'orbiflow',
  sig: '442', print: 'jets', chart: 'klein', devKey: 'ipad', act: 'ambient', attended: true, focused: true,
  frames: 120, skips: 0, pops: 0, anom: ['sampled-scene-pulse'] };
const report = changes => visualAlerts(date, changes.map((c, i) => ({ ...ep, id: i + 1, ...c })), config);

test('a zero-skip ambient alert survives without a note, independent of view size, basis, ordering or duplicates', () => {
  const tally = report([{}, { id: 1 }, { frames: 1, by: 'shown', ts: toMs - 1, focused: false, framed: true,
    anom: ['severe-ghosting', 'sampled-scene-pulse', 'severe-ghosting'], anomaliesOmitted: 2 },
    { anom: ['draw-gap', 'cold-start-hitch', 'noop-click'] }]);
  assert.deepEqual([tally.checked, tally.flagged, tally.measuredOnly, tally.omitted], [3, 2, 0, 1]);
  assert.deepEqual(tally.groups.map(g => g.rows.map(r => r.id)), [[3], [3, 1]]);
  for (const kind of [...VISUAL_FAMILIES.any.anom, 'sampled-scene-repeat', 'sampled-scene-pulse',
    'visual-stall', 'pan-drift', 'comma-screen-fill', 'edge-color-band', 'play-dir-flip'])
    assert.equal(report([{ anom: [kind], ...(kind === 'disc-rim-gap' && { sig: '*642', print: 'scrolls', chart: 'disc' }) }]).flagged, 1, kind);
});

test('a retained pulse and a measured change without an alert each have one row with the paired RGB changes', () => {
  const { motion, picture, delta } = JSON.parse(readFileSync(new URL('../fixtures/jet-picture.json', import.meta.url)));
  const jetMotion = { ...motion, ...picture, ...delta, extra: 'private@example.invalid' };
  const measured = { jetMotion, frames: motion.frames, visiblePanes: 'pattern', anom: [], anomaliesOmitted: 1 };
  const named = { ...measured, visiblePanes: 'both', anom: ['sampled-scene-pulse'], anomaliesOmitted: 0 };
  const a = report([measured, named, { ...measured, print: 'fluid', skips: 1 }]);
  assert.deepEqual([a.flagged, a.measuredOnly, a.omitted, a.withCounters.measuredOnly], [1, 1, 1, 1]);
  assert.deepEqual(a.groups.map(g => [g.alert, g.rows.map(r => r.id)]), [[true, [2]], [false, [1]]]);
  for (const group of [...a.groups, ...a.withCounters.groups]) {
    assert.match(group.rows[0].detail, /Before bloom · fixed-camera change 0\.25 median, 2 peak RGB levels per draw \(2 qualifying runs\)/);
  }
  const summary = JSON.parse(readFileSync(new URL('../fixtures/summary-sample.json', import.meta.url)));
  summary.visualAlerts = { ...a, date: summary.date };
  const html = renderPage({ summary, config }).split(' id="visual-alerts"')[1].split('</section>')[0];
  assert.match(html, /Detector alerts.*Brightness pulse.*episode=2\b.*Measurements without a matching alert.*Large change.*episode=1\b/s);
  assert.doesNotMatch(html, /private@example/);

  for (const visiblePanes of ['unknown', 'mixed']) {
    const unplaced = report([{ ...measured, visiblePanes }]);
    assert.equal(unplaced.flagged, 0);
    assert.match(unplaced.groups[0].rows[0].detail, /For inspection only.*Large change/);
  }
  for (const change of [{ visiblePanes: 'covered' }, { visiblePanes: 'surface' }, { frames: 0 },
    { visiblePanes: undefined, mode: 'surface' }, { print: 'weave' }, { surfaceMixed: true }])
    assert.deepEqual(report([{ ...measured, ...change }]).groups, []);
});

test('only a valid burst clearly above both pulse thresholds can warn from rounded measurements alone', () => {
  const { motion, picture, delta } = JSON.parse(readFileSync(new URL('../fixtures/jet-picture.json', import.meta.url)));
  const row = patch => ({ frames: motion.frames, jetMotion: { ...motion, ...picture, ...delta, ...patch } });
  const measure = patch => report([{ ...row(patch), anom: [] }]);
  // After rounding to four decimals, a gap of 0.0002 from four times
  // the median can be rounding alone. A gap of 0.0003 cannot.
  for (const patch of [{ pictureDeltaMedian: 0.1, pictureDeltaPeak: 1 }, { pictureDeltaPeak: 1.0002 },
    { pictureDeltaPeak: 1.00024 }, { pictureDeltaRuns: 3 }, { pictureDeltaPeak: Infinity },
    { pictureDeltaPeak: 256 }, { pictureDeltaMedian: 0 }, { pictureFixedMs: 0 }, { v: 2 }])
    assert.deepEqual(measure(patch).groups, [], JSON.stringify(patch));
  assert.equal(measure({ pictureDeltaPeak: 1.0003 }).measuredOnly, 1);
  assert.equal(measure({ pictureDeltaMedian: 0.1, pictureDeltaPeak: 1.0001 }).measuredOnly, 1);
  const named = report([row({ pictureDeltaPeak: 1 }), row({ pictureDeltaRuns: 3 })]);
  assert.deepEqual([named.flagged, named.measuredOnly], [2, 0]);
  const rows = named.groups[0].rows;
  assert.match(rows.find(r => r.id === 1).detail, /0\.25 median, 1 peak/);
  assert.equal(rows.find(r => r.id === 2).detail, undefined);
});

test('only eligible recordings from this day with both raw counters at zero qualify', () => {
  const tally = report([{ producer: 'lab' }, { producer: 'agent' }, { host: 'local' }, { pageKey: 'cut' },
    { app: 'unknown' }, { ts: fromMs - 1 }, { ts: toMs }, { attended: false }, { focused: false }, { sleep: true },
    { hidden: true }, { reason: 'pagehide' }, { pops: 1 }, { skips: 1, counted: 0, tailSkips: 1 },
    { id: -1 }, { id: null }, { skips: null }, { pops: undefined }]);
  assert.equal(tally.checked, 0);
  assert.equal(tally.groups.length, 0);
});

test('a tab switch can end a real gesture, but its samples stay separate from visible warnings', () => {
  const exit = { act: 'drag', hand: true, focused: false, hidden: true, reason: 'hidden',
    by: 'shown', drawHz: 60, devKey: 'pixel10', frames: 224, skips: 8, pops: 1, tailSkips: 1,
    presentation: { bins: [3, 10, 198, 11, 1] }, anom: [] };
  const navigation = { reason: 'pagehide', hand: true, act: 'wheel', hidden: false, focused: false };
  const mixed = report([exit, { ...exit, id: 1 }, navigation,
    { ...exit, hidden: false, reason: 'pagehide', skips: 1, tailSkips: 2, anom: ['severe-ghosting'] },
    ...[{ attended: false }, { hand: false }, { hand: undefined }, { frames: 0 }, { frames: 0.5 },
      { reason: 'idle' }, { reason: 'idle-sleep' }, { sleep: true }, { producer: 'agent' },
      { host: 'local' }, { pageKey: 'cut' }, { ts: toMs }, { skips: null }].map(e => ({ ...exit, ...e }))]);
  const a = mixed.atExit;
  assert.equal(mixed.checked, 0);
  assert.equal(mixed.withCounters, undefined);
  assert.deepEqual([a.checked, a.flagged, a.measuredOnly, a.timingOnly], [3, 2, 0, 1]);
  const rows = a.groups.flatMap(g => g.rows);
  const row = id => rows.find(e => e.id === id);
  assert.deepEqual([row(1).skips, row(1).pops, row(1).excludedAtExit], [8, 1, 1]);
  assert.match(row(1).detail, /11 at 25 ms, 1 at 33 ms or longer, 3 at 0 ms.*spacing unknown/);
  assert.deepEqual([row(3).skips, row(3).pops, row(3).excludedAtExit], [0, 0, 0]);
  assert.equal(row(4).excludedAtExit, 1);
  const summary = JSON.parse(readFileSync(new URL('../fixtures/summary-sample.json', import.meta.url)));
  summary.visualAlerts = { ...mixed, date: summary.date };
  const html = renderPage({ summary, config }).split(' id="visual-alerts"')[1].split('</section>')[0];
  assert.match(html, /Page hidden or closed/);
  assert.match(html, /episode=1\b.*8 skips · 1 excluded at exit · 1 pop.*11 at 25 ms/);
  assert.match(html, /episode=3\b.*0 skips · 0 pops/);
  assert.match(html, /option value="pixel10"/);
  assert.doesNotMatch(html, /undefined|With skips or pops/);
});

// Inspect visible input outside focus and direct-input exits with no drawn
// frames. Neither changes any of the three attended populations.
test('unfocused gestures link overlapping warnings once, without promoting browser timing or idle windows', () => {
  const gesture = { attended: false, focused: false, framed: false, hidden: false, sleep: false,
    act: 'wheel', hand: true, devKey: 'pixel10', sig: '*632', zoom: 3.706, visiblePanes: 'pattern',
    anom: ['sampled-scene-fringe', 'private@example.invalid', 'wheel-cadence-jerk'], ghost: 0.6,
    loadContext: { v: 1, cpuStatus: 'observed', cpuPeak: 'serious' } };
  const attended = [{ id: 40 }, { id: 41, skips: 1 }, { id: 42, hand: true, reason: 'hidden' }];
  const { inspection, ...counts } = report([gesture, { ...gesture, id: 1 }, { ...gesture, id: 40 },
    { ...gesture, act: 'turn', anom: [], ghost: 0, pops: 1, fid: 'soft' }, ...attended,
    ...[{ hand: false }, { hand: undefined }, { hidden: true }, { hidden: undefined },
      { sleep: true }, { sleep: undefined }, { framed: true }, { focused: null }, { reason: 'idle-sleep' },
      { reason: 'pagehide' }, { frames: 0 }, { frames: 1.5 }, { host: 'local' }, { producer: 'agent' },
      { producer: 'lab' }, { ts: toMs }, { pageKey: 'cut' }, { pops: null },
      { ghost: 0, anom: ['shown-freeze'], anomaliesOmitted: 2 }].map(c => ({ ...gesture, ...c }))]);
  assert.deepEqual(counts, report(attended));
  assert.equal(inspection.listed, 2);
  const rows = inspection.groups.flatMap(g => g.rows);
  assert.deepEqual(rows.map(r => r.id), [1, 4]);
  assert.match(rows[0].detail, /Repeated bright detail.*Uneven wheel movement.*peak score 0.6/);
  assert.match(rows[1].detail, /Reduced sharpness/);
  assert.doesNotMatch(JSON.stringify(inspection), /private@example|shown-freeze/);
  const summary = JSON.parse(readFileSync(new URL('../fixtures/summary-sample.json', import.meta.url)));
  summary.visualAlerts = { ...report([gesture]), date: summary.date };
  const html = renderPage({ summary, config }).split(' id="visual-alerts"')[1].split('</section>')[0];
  assert.match(html, /For inspection only/);
  assert.match(html, /Input without window focus/);
  assert.match(html, /option value="pixel10"/);
  assert.match(html, /data-id="1" data-dev="pixel10" data-cpu="pressure"/);
  assert.equal((html.match(/episode=1\b/g) ?? []).length, 1);
  assert.doesNotMatch(html, /private@example|undefined/);
});

test('inspection with no drawn frame requires positive layout measurements in the correct pane', () => {
  const exit = { frames: 0, hand: true, act: 'tc-tab', reason: 'hidden', hidden: true,
    anom: ['sampled-scene-pulse', 'tc-tab-jump', 'cut-band-jagged', 'viewport-clip'] };
  const tcTabs = { checked: 2, jumps: 1, maxPx: 13 };
  const cutBands = { checked: 2, jagged: 1, handleEnds: 1, jaggedEnds: 1, maxPx: 7 };
  const clip = { pane: 'pattern', edge: 'bottom', direction: 'overflow', offsetPx: 12 };
  const { inspection, ...counts } = report([{ ...exit, tcTabs }, { ...exit, reason: 'pagehide',
    hidden: false, visiblePanes: 'surface', cutBands, viewportClips: [clip], anom: [] },
    { ...exit, reason: 'idle', focused: false, attended: false, hidden: false, sleep: false, viewportClips: [clip] },
    ...[{}, { tcTabs: { ...tcTabs, jumps: 0 } }, { cutBands: { ...cutBands, checked: 0 } },
      { cutBands, visiblePanes: 'pattern' }, { viewportClips: [clip], visiblePanes: 'mixed' },
      { viewportClips: [{ ...clip, offsetPx: 0 }] }, { viewportClips: [{ ...clip, offsetPx: Infinity }] },
      { tcTabs, hand: false }, { tcTabs, attended: false }, { tcTabs, reason: 'idle' },
      { tcTabs, sleep: true }, { tcTabs, producer: 'lab' }].map(c => ({ ...exit, ...c }))]);
  assert.deepEqual(counts, report([]));
  assert.equal(inspection.listed, 3);
  const rows = inspection.groups.flatMap(g => g.rows).sort((a, b) => a.id - b.id);
  assert.match(rows[0].detail, /1 of 2 switches.*13 CSS px/);
  assert.match(rows[1].detail, /jagged overlap.*7 CSS px/);
  assert.doesNotMatch(rows[1].detail, /Clipped view/);
  assert.match(rows[2].detail, /Clipped view.*bottom overflow 12 CSS px/);
  assert.doesNotMatch(JSON.stringify(inspection), /Brightness pulse/);
});

test('a completed Surface crop can report a risk after the final frame, for inspection only', () => {
  const exit = { frames: 0, hand: true, reason: 'hidden', hidden: true, visiblePanes: 'surface',
    surfaceAliasQueued: 4, surfaceAliasChecks: 3, surfaceAliasRisks: 1, anom: ['surface-alias-risk'] };
  const unfocused = { ...exit, reason: 'idle', hidden: false, focused: false, sleep: false, attended: false };
  const { inspection, ...scores } = report([exit, { ...unfocused, visiblePanes: 'both', anom: [] },
    ...[{ surfaceAliasChecks: 0 }, { surfaceAliasQueued: 1 }, { surfaceAliasRisks: 1.5 },
      { surfaceAliasRisks: 0 }, { surfaceAliasRisks: 4 }, { visiblePanes: 'mixed' },
      { visiblePanes: 'pattern' }, { hand: false }, { producer: 'lab' }].map(p => ({ ...exit, ...p }))]);
  assert.deepEqual(scores, report([]));
  assert.equal(inspection.listed, 2);
  assert.deepEqual(inspection.groups.map(g => g.alert), [true, false]);
  for (const g of inspection.groups) assert.match(g.rows[0].detail, /3\/4 crops read · 1 with aliasing risk/);
});

test('measurements without matching alerts retain their own units, validated samples and settled zero-frame reads', () => {
  const cutBands = { checked: 3, jagged: 2, handleEnds: 1, jaggedEnds: 1, maxPx: 4 };
  const crops = { surfaceAliasQueued: 4, surfaceAliasChecks: 3, surfaceAliasRisks: 1 };
  const blank = { blankFramesMode: 'window-delta', blankFrames: 2, blankProbes: 21 };
  const none = { anom: [] };
  const t = report([{ ...none, ...blank }, { ...none, ...crops, frames: 0, cutBands },
    { ...none, fid: 'blurry', fidGrade: 'sharp' }, { ...none, ghost: 0.4 },
    { ...crops, anom: ['surface-alias-risk'] }, { ...blank, anom: ['severe-ghosting'] }]);
  assert.deepEqual([t.checked, t.measuredOnly, t.flagged], [6, 4, 2]);
  assert.equal(t.groups.find(g => !g.alert && g.label === 'Surface aliasing risk').rows.length, 1);
  assert.match(t.groups.find(g => g.alert && g.label === 'Surface aliasing risk').rows[0].detail, /1 with aliasing risk/);
  const text = JSON.stringify(t.groups);
  for (const v of ['2 of 21 probes', '2/3 checked', '3/4 crops read', 'worst grade blurry', 'peak score 0.4']) assert.ok(text.includes(v), v);
  const invalid = report([{ ...crops, surfaceAliasChecks: 0 }, { cutBands: { ...cutBands, checked: 0 } },
    { ...blank, blankProbes: 1 }, { ...blank, blankFramesMode: 'lifetime' }, { ghost: 0.399 }, { ghost: 8 },
    { frames: 0, fidGrade: 'blurry', ghost: 1 }].map(c => ({ ...c, ...none })));
  assert.equal(invalid.groups.length, 0);
});

test('the daily report lists ghost peaks up to 2 once, with or without a matching alert', () => {
  const tally = report([{ anom: [], ghost: 1.12 }, { anom: [], ghost: 2 },
    { anom: ['severe-ghosting'], ghost: 1.93 }, { anom: [], ghost: 2.001 }, { anom: [], ghost: '1.2' }]);
  assert.deepEqual([tally.measuredOnly, tally.flagged], [2, 1]);
  const rows = tally.groups.flatMap(g => g.rows).sort((a, b) => a.id - b.id);
  assert.deepEqual(rows.map(r => [r.id, r.detail]), [[1, 'peak score 1.12'], [2, 'peak score 2'], [3, 'peak score 1.93']]);
});

test('inspector links and pressure use only the selected recording, without copying raw metadata into the page', () => {
  const secret = 'private@example.invalid';
  const a = report([{ dev: secret, devId: secret, url: secret, sess: secret, view: secret, sig: secret,
    print: secret, chart: secret, devKey: secret, build: secret, anom: [secret, 'sampled-scene-pulse'],
    loadContext: { v: 1, cpuStatus: 'blocked', cpuPeak: 'critical' } }, { loadContext: { v: 1, cpuStatus: 'observed', cpuPeak: 'serious' } }]);
  assert.ok(!JSON.stringify(a).includes(secret));
  const s = JSON.parse(readFileSync(new URL('../fixtures/summary-sample.json', import.meta.url)));
  const page = () => renderPage({ summary: s, config });
  assert.ok(!page().includes('id="visual-alerts"'));
  s.visualAlerts = { ...a, date: s.date };
  const part = page().split(' id="visual-alerts"')[1].split('</section>')[0];
  assert.ok(!part.includes(secret));
  // Static copy is outside the publisher's masking of data from notes.
  assert.doesNotMatch(part, /recording|transcri|diariz|\.m4a|hi-q|screenpipe|\btapes?\b(?!-out)|-flush\b|speaker_gate|recorder/i);
  assert.ok(part.includes('episode=1') && part.includes('episode=2'));
  assert.match(part, /CPU pressure unknown/);
  assert.match(part, /CPU pressure serious/);
  assert.match(part, /id="visual-filters"/);
  assert.doesNotMatch(part, /With skips or pops/);
});

test('uneven motion stays visible with no whole skip and is distinct from a slow timer', () => {
  const kinds = ['drag-cadence-jerk', 'wheel-cadence-jerk', 'zoom-cadence-jerk', 'motion-cadence-jerk'];
  const tally = report([
    ...kinds.map(k => ({ anom: [k, k] })),
    { anom: ['drag-cadence-jerk', 'moderate-ghosting'] },
    { anom: ['motion-cadence-jerk'], motionModes: { 'motion-cadence-jerk': ['coast', 'play', 'coast', 'private'] } },
    { anom: ['freeze-stall', 'cold-start-hitch', 'shown-gap', 'noop-click'] },
    { anom: [], loadContext: { v: 1, cpuStatus: 'observed', cpuPeak: 'critical' } },
  ]);
  assert.equal(tally.flagged, 6);
  assert.equal(tally.measuredOnly, 0);
  assert.equal(tally.groups.length, 5);
  assert.equal(tally.groups.flatMap(g => g.rows).length, 7);
  assert.equal(tally.groups.flatMap(g => g.rows).find(r => r.id === 6).detail, 'coast, play');
  assert.ok(!JSON.stringify(tally).includes('private'));
});

test('switch and stall measurements survive truncated events without diagnosing a visual fault', () => {
  const stall = { stallCount: 2, maxStallMs: 250, anom: [] };
  const stalledSwitch = { ...stall, switchMs: 282, frames: 0, hand: true };
  const a = report([stalledSwitch, { ...stall, switchMs: 150, anom: ['view-switch-stall', 'work-freeze'] },
    { ...stall, skips: 2, anom: ['severe-ghosting'] },
    { ...stall, hand: true, reason: 'pagehide', hidden: true },
    { ...stalledSwitch, reason: 'pagehide', hidden: true },
    { ...stall, hand: true, attended: false, focused: false, hidden: false, sleep: false }]);
  assert.deepEqual([a.checked, a.flagged, a.measuredOnly, a.timingOnly], [2, 0, 0, 2]);
  assert.equal(a.inspection, undefined);
  assert.ok(a.groups.every(g => g.timing && !g.alert));
  const switches = a.groups.find(g => g.label === 'Slow view switches');
  assert.equal(switches.rows.length, 2);
  assert.match(switches.rows.find(r => r.id === 1).detail, /282 ms.*display time unknown/);
  assert.match(a.atExit.groups[0].rows[0].detail, /250 ms peak.*whole episode/);
  assert.equal(a.withCounters.flagged, 1);
  assert.equal(a.withCounters.timingOnly, 0);
  const no = report([{ switchMs: 149.9 }, { switchMs: '150' }, { switchMs: Infinity }, { switchMs: 600001 },
    { maxStallMs: 249.9 }, { stallCount: 0 }, { stallCount: 1.2 }, { maxStallMs: Infinity },
    { maxStallMs: 600001 }, { stallCount: 1000001 }, { maxStallMs: null },
    { switchMs: 150, producer: 'agent' }].map(p => ({ ...stall, maxStallMs: p.switchMs != null ? 0 : 250, ...p })));
  assert.deepEqual(no.groups, []);
});

test('separate presentation evidence counts each episode once without promoting a timing gap to a picture fault', () => {
  const timed = { pairs: 60, held: 2, lost: 0, spacing: { intervals: 1, within1s: 1, maxMs: 800 } };
  const old = { by: 'shown', drawHz: 60, presentation: { bins: [0, 5, 77, 1, 0] } };
  const tally = report([
    { anom: [], presentation: timed }, { anom: [], ...old },
    { anom: ['shown-freeze', 'tab-return'] },
    { anom: ['drag-cadence-jerk'], presentation: timed },
    { anom: [], presentation: timed, ghost: 0.7 },
    { anom: ['shown-freeze'], presentation: { pairs: 3, held: 0, lost: 1 } },
  ]);
  assert.deepEqual([tally.checked, tally.flagged, tally.measuredOnly, tally.timingOnly], [6, 1, 1, 4]);
  const details = id => tally.groups.filter(g => g.timing).flatMap(g => g.rows.filter(r => r.id === id).map(r => r.detail));
  assert.match(details(1)[0], /2 held.*60 timed pairs.*800 ms/);
  assert.match(details(2)[0], /1 at 25 ms.*rounded.*spacing unknown/);
  assert.match(details(3)[0], /tab return/);
  assert.equal(details(6).length, 2);
  assert.ok(details(6).some(x => /1 lost/.test(x)));
  const summary = JSON.parse(readFileSync(new URL('../fixtures/summary-sample.json', import.meta.url)));
  summary.visualAlerts = { ...tally, date: summary.date };
  const html = renderPage({ summary, config }).split(' id="visual-alerts"')[1].split('</section>')[0];
  assert.match(html, /1 had a visual alert.*1 more had measurements to inspect.*4 additional episodes/);
  assert.match(html, /Browser timing to review/);
  assert.equal((html.match(/episode=6\b/g) ?? []).length, 2);
  const invalid = report([
    { ...old, by: 'clock' }, { ...old, drawHz: 120 }, { ...old, presentation: { bins: [0, 2, 12, 0, 0] } },
    { ...old, presentation: { bins: [0, -1, 12, 1, 0] } }, { presentation: { pairs: 2, held: 2, lost: 1 } },
    { presentation: { pairs: 0, held: 0, lost: 0, gaps: 1, pending: 1, missing: 3 } },
    { presentation: { pairs: 21, held: '1', lost: 0 } }, { presentation: timed, hidden: true },
  ].map(c => ({ ...c, anom: [] })));
  assert.deepEqual(invalid.groups, []);
});

test('sustained delays stay in their group alongside held and lost pairs without counting a visit twice', () => {
  const events = [];
  for (const change of [{}, { skips: 1 }, { hand: true, hidden: true, reason: 'pagehide' }]) {
    for (const held of [0, 1]) {
      const presentation = { pairs: 12, held, lost: 1 - held, latency: { samples: 3, medianMs: 50 } };
      events.push({ ...change, anom: [], presentation });
    }
  }
  const tally = report(events);
  for (const [i, group] of [tally, tally.withCounters, tally.atExit].entries()) {
    assert.equal(group.timingOnly, 2);
    assert.equal(group.flagged, 0);
    for (const label of ['Held or co-presented pairs', 'Delayed browser presentation']) {
      const ids = group.groups.find(g => g.label === label).rows.map(r => r.id);
      assert.deepEqual(ids, [2 * i + 2, 2 * i + 1]);
    }
  }
});

// A detector which increments the pop counter cannot appear in the zero
// group. Cover the whole set of visual pop kinds and keep raw counters
// distinct from skips left after scoring exclusions.
test('warnings with skips or pops keep their own denominator and inspector links', () => {
  const ghost = { anom: ['moderate-ghosting'], ghost: 0.5 };
  const events = [{ ...ghost, id: 22, skips: 2, counted: 0, tailSkips: 2,
    loadContext: { v: 1, cpuStatus: 'observed', cpuPeak: 'critical' } },
    { ...ghost, id: 22, pops: 1 }, { pops: 1, anom: [], popKinds: { 'local-figure-pop': 1 },
      print: 'clocks', mode: 'pattern' },
    { pops: 2, skips: 1, anom: [], fidGrade: 'soft' },
    { skips: 1, anom: [], presentation: { pairs: 6, held: 1, lost: 1 } },
    { skips: 4, anom: [], anomaliesOmitted: 1 }, { skips: 1, hidden: true },
    { skips: 2, producer: 'lab' }, { pops: 1, attended: false }, { pops: 1, ts: toMs },
    { skips: -1 }, { pops: 0.5 }, { skips: 1, pops: null }];
  const empty = report(events);
  const extra = empty.withCounters;
  assert.equal(empty.checked, 0);
  assert.deepEqual([extra.checked, extra.flagged, extra.measuredOnly, extra.timingOnly, extra.omitted], [5, 2, 1, 1, 1]);
  const mixed = report([...events, { id: 30, ...ghost }]);
  assert.deepEqual(mixed.withCounters, extra);
  assert.equal(mixed.checked, 1);
  assert.equal(mixed.flagged, 1);
  assert.deepEqual(mixed.groups[0].rows.map(r => r.id), [30]);
  const high = extra.groups.flatMap(g => g.rows).filter(r => r.id === 22);
  assert.deepEqual(high.map(r => [r.skips, r.pops, r.pressure]), [[2, 0, 'critical']]);
  const s = JSON.parse(readFileSync(new URL('../fixtures/summary-sample.json', import.meta.url)));
  s.visualAlerts = { ...empty, date: s.date };
  const html = renderPage({ summary: s, config }).split(' id="visual-alerts"')[1].split('</section>')[0];
  assert.match(html, /With skips or pops/);
  assert.match(html, /id="visual-filters" hidden/);
  assert.match(html, /data-id="22" data-dev="[^"]+" data-cpu="pressure"/);
  assert.match(html, /data-id="3" data-dev="[^"]+" data-cpu="unknown"/);
  assert.match(html, /class="visual-group" data-alert/);
  assert.match(html, /episode=22\b.*2 skips · 0 pops.*CPU pressure critical/);
  assert.match(html, /episode=3\b/);
  assert.doesNotMatch(html, /episode=7\b/);
});

test('each known visual pop reaches the tracker once, even without an anomaly', () => {
  for (const kind of VISUAL_FAMILIES.pops.pops) {
    const e = { print: kind.startsWith('clocks-') ? 'clocks' : 'scrolls', mode: 'pattern',
      anom: [], popKinds: { [kind]: 1 }, pops: 1 };
    const a = report([e]).withCounters;
    assert.equal(a.flagged, 1, kind);
    assert.equal(a.groups.flatMap(g => g.rows).length, 1, kind);
  }
  const counters = report([
    { anom: ['local-figure-pop'], print: 'scrolls', mode: 'pattern', pops: 3,
      popKinds: { 'local-figure-pop': 1, 'scrolls-copies': 1, 'clocks-copies': 1 } },
    { anom: ['viewport-clip'], pops: 1, popKinds: { 'viewport-clip': 1 }, frames: 0,
      viewportClips: [{ pane: 'pattern', edge: 'bottom', direction: 'overflow', offsetPx: 13 }] },
    { anom: ['feature-label-jump'], pops: 1, popKinds: { 'feature-label-jump': 1 } },
    { anom: [], print: 'clocks', pops: 1, popKinds: { 'scrolls-copies': 1 } },
    { anom: [], pops: 1, popKinds: { 'secret@example.invalid': 1 } },
    { anom: [], pops: 1, popKinds: { 'viewport-clip': 1 },
      viewportClips: [{ pane: 'secret@example.invalid', edge: 'secret@example.invalid', offsetPx: NaN }] },
    { anom: ['motion-cadence-jerk'], pops: 1, popKinds: { 'cadence-jerk-pop': 1 } },
  ]).withCounters;
  assert.equal(counters.flagged, 5);
  const listed = counters.groups.flatMap(g => g.rows);
  assert.deepEqual(listed.map(e => e.id).sort(), [1, 2, 3, 6, 7]);
  assert.match(listed.find(e => e.id === 2).detail, /pattern.*bottom.*13 CSS px/);
  assert.doesNotMatch(JSON.stringify(counters), /secret|NaN|clocks-copies/);
});

test('counter handoffs and pending updates remain timing evidence, distinct from visual alerts', () => {
  const meter = { mode: 'on', account: 7, writes: 0 };
  const tally = report([
    { anom: [], frames: 0, skipMeter: { ...meter, carriedWaitMs: 310, canvas: 7 } },
    { anom: [], skips: 1, skipMeter: { ...meter, canvas: 6, pendingMs: 25 } },
    { anom: [], skipMeter: { ...meter, canvas: 7, pendingMs: 300 } },
    { anom: [], skipMeter: { ...meter, canvas: 6, pendingMs: -5 } },
    { anom: [], skipMeter: { ...meter, canvas: 6, mode: 'off', pendingMs: 89 } },
  ]);
  for (const part of [tally, tally.withCounters]) {
    assert.deepEqual([part.flagged, part.measuredOnly, part.timingOnly], [0, 0, 1]);
    assert.equal(part.groups.length, 1);
    assert.ok(part.groups[0].timing);
  }
  assert.match(tally.groups[0].rows[0].detail, /310 ms.*started earlier/);
  assert.match(tally.withCounters.groups[0].rows[0].detail, /At least 25 ms/);
});

test('completed counter waits survive a caught-up canvas, separately from pending and carried updates', () => {
  const audit = createSkipMeterAudit(() => 'on');
  audit.changed(0, 1, 100);
  audit.submitted(1, 350);
  const done = audit.snapshot(1, 400);
  assert.equal(done.canvas, done.account);
  audit.changed(1, 2, 420);
  audit.resetWindow({ keepPending: true });
  audit.submitted(2, 830);
  audit.changed(2, 3, 860);
  audit.submitted(3, 1160);
  audit.changed(3, 4, 1200);
  const mixed = audit.snapshot(4, 1215);
  const sample = skipMeter => ({ anom: [], skips: 1, skipMeter });
  const a = report([sample(done), sample(mixed), { ...sample(done), anom: ['blank-screen'] },
    sample({ ...done, maxWaitMs: 249.9 }), sample({ ...done, writes: 0 }),
    sample({ ...done, maxWaitMs: Infinity }), sample({ ...done, maxWaitMs: 'private@example.invalid' }),
    { ...sample({ ...done, mode: 'hidden' }), reason: 'hidden', hand: true, hidden: true }]);
  const completed = part => part.groups.find(g => g.label === 'Completed skip counter waits of at least 250 ms');
  const c = completed(a.withCounters);
  assert.ok(c.timing && !c.alert);
  assert.deepEqual([a.withCounters.flagged, a.withCounters.measuredOnly, a.withCounters.timingOnly], [1, 0, 2]);
  assert.deepEqual(c.rows.map(e => e.id), [3, 2, 1]);
  assert.match(c.rows[2].detail, /250 ms.*canvas submission.*display time unknown/);
  assert.match(c.rows[1].detail, /300 ms/);
  assert.doesNotMatch(c.rows[1].detail, /410 ms|15 ms/);
  const other = a.withCounters.groups.filter(g => g.timing && g !== c).flatMap(g => g.rows.map(e => e.detail));
  assert.equal(other.length, 2);
  assert.match(other.join(' '), /410 ms/);
  assert.match(other.join(' '), /15 ms/);
  assert.equal(completed(a.atExit).rows[0].id, 8);
  assert.doesNotMatch(JSON.stringify(a), /private@example/);
});

test('spatial sampling adds context only to visible blur evidence', () => {
  const pattern = { visiblePanes: 'pattern', regionPpt: { top: 2.45, bottom: .125 },
    peakRegionPpt: { top: 5.8 }, anom: [] };
  const dec = report([pattern, { ...pattern, anom: ['uhp-top-blur'], chart: 'uhp' },
    { ...pattern, fid: 'soft' }, { ...pattern, visiblePanes: 'surface', fid: 'soft' }]);
  assert.deepEqual([dec.flagged, dec.measuredOnly], [1, 2]);
  const rows = dec.groups.flatMap(g => g.rows);
  assert.equal(rows.length, 3);
  for (const id of [2, 3]) assert.match(rows.find(r => r.id === id).detail,
    /backing px.*last sample top 2.45, bottom 0.125.*independent peaks top 5.8/);
  assert.doesNotMatch(rows.find(r => r.id === 4).detail, /backing px/);
});

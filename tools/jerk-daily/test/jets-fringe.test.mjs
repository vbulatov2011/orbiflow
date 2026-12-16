// Jets only. Cover image sampling with and without a warning, the zoom
// gesture, the exact linked scale, and a later independent comparison.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { sanitizeJetMotion } from '../../../collector/src/jet-motion.js';
import { loadConfig } from '../lib/day.mjs';
import { slim } from '../lib/telemetry.mjs';
import { classify, joinNotes } from '../lib/notes.mjs';
import { jetMotionEvidence } from '../lib/jet-motion.mjs';
import { reportCoverage } from '../lib/report-coverage.mjs';
import { gestureOf, returnMeasurement } from '../lib/return-reading.mjs';
import { visualAlerts } from '../lib/visual-alerts.mjs';
import { fixQueue } from '../lib/score.mjs';

const config = loadConfig(undefined, null);
const date = '2026-12-15', ts = Date.parse(date + 'T18:00:00Z');
const url = 'k=*632&print=jets&tc=g1_p6.103254.345012&v=-34.2981895_-31.8187734_0&z=3.706';
const text = 'Feedback for Orbiflow. When I zoomed into #' + url + ", I'm seeing fringing. Maybe the solver needs to be updated to avoid this kind of artifact.";
const motion = { ...JSON.parse(readFileSync(new URL('../fixtures/jet-motion.json', import.meta.url), 'utf8')), solver: 'flat' };
const fringe = { patches: 18, ridges: 2, peak: 14 };
const wide = { profiles: 16, matched: 3, longestSpanPx: 16 };
const zero = { profiles: 16, matched: 0, longestSpanPx: 0 };
const e = { id: 1, ts, dur: 1000, app: 'orbiflow', pageKey: 'orbiflow', host: 'github-pages', build: 'abcd123',
  devKey: 'pixel10', dev: 'Pixel 10 · Chrome', browser: 'Chrome', sig: '*632', print: 'jets', chart: 'plane',
  act: 'zoom-pinch', zoom: 3.706, jetsLook: 'glow', url, frames: 60, skips: 0, pops: 0, anom: [], focused: true,
  attended: true, jetMotion: { ...motion, fringe } };
const join = (rows, words = text) => joinNotes([{ id: 'n-1215-100000', ts, text: words }], rows, config)[0];
const report = (n, rows) => reportCoverage(date, [n], rows, { rows: [] }, config);

test('full, compact and saved readings agree with the collector, including a measured zero', () => {
  for (const probe of [fringe, { patches: 9, ridges: 0, peak: 0 }]) {
    const m = { ...motion, fringe: { ...probe, private: 'unused' } };
    for (const raw of [{ diagnostics: { jetMotion: m } }, { jetMotion: m }]) {
      const row = slim(raw, config);
      assert.deepEqual(row.jetMotion, sanitizeJetMotion(m));
      assert.deepEqual(row.jetMotion.fringe, probe);
      assert.deepEqual(slim(row, config).jetMotion, row.jetMotion);
      assert.match(jetMotionEvidence(row.jetMotion), /before bloom.*peak contrast/);
    }
  }
  for (const bad of [undefined, null, { ...fringe, patches: 1 }, { ...fringe, peak: 7 },
    { ...fringe, peak: 256 }, { ...fringe, ridges: 20 }, { ...fringe, ridges: 1.5 }]) {
    const m = { ...motion, fringe: bad };
    assert.deepEqual(slim({ jetMotion: m }, config).jetMotion, motion);
    assert.deepEqual(sanitizeJetMotion(m), motion);
  }
});

test('classify reported Jets fringing separately from seams and solver diagnoses', () => {
  assert.equal(classify(text).fringeZoom, 3.706);
  for (const words of [text, "I'm seeing fringing when I zoom into Jets.", 'Bright fringes in the Jets.']) {
    const c = classify(words);
    assert.equal(c.category, 'visual', words);
    assert.ok(c.symptoms.includes('jets-fringe'), words);
  }
  for (const words of ['The Jets have no fringing.', 'Please check for fringing on Jets.',
    'Fringing on the clocks, unlike Jets.', 'The solver has a bug.', 'I see artifacts on Jets.'])
    assert.ok(!classify(words).symptoms.includes('jets-fringe'), words);
});

test('zoomed evidence is a partial lead from the selected gesture, even if another artifact fired', () => {
  const wrong = { ...e, id: 2, zoom: 3.705, url: '', anom: ['center-seam', 'blank-screen'] };
  const primary = { ...e, ts: ts - 5000, act: 'drag', acts: ['zoom-pinch'], jetsZoomChanged: true };
  const rows = [wrong, primary];
  const n = join(rows);
  assert.deepEqual([n.episodeId, n.caught, n.evidenceEpisodes], [1, 'partly', [1]]);
  assert.match(n.why, /2\/18 patches.*14\/255.*3\.706.*scale varied/);
  const coverage = report(n, rows);
  assert.equal(coverage.rows[0].checks.length, 2);
  assert.match(coverage.rows[0].checks[0].detail, /2\/18 patches/);
  assert.equal(coverage.rows[0].checks[1].detail, null);
  const [task] = fixQueue({ date, devices: {}, notes: { items: [n] }, reportCoverage: coverage }, config);
  assert.match(task.title, /verify Jets fringing/);
  assert.match(task.prompt, /before bloom and on screen/);
  assert.match(task.prompt, /profiles checked, matches and longest span/);
  for (const change of [{ zoom: 3.707 }, { print: 'clocks' }, { hidden: true }, { attended: false }, { frames: 0 }])
    assert.equal(join([{ ...e, ...change }]).episodeId, undefined, JSON.stringify(change));
  for (const change of [{ act: 'play' }, { ts: ts - 60000 }, { jetMotion: motion }]) {
    const row = { ...e, ...change, anom: ['center-seam', 'blank-screen'], skips: 33, pops: 9 };
    const missing = join([row]);
    assert.equal(missing.caught, 'no');
    assert.equal(report(missing, [row]).rows[0].checks[0].detail, null);
  }
});

test('diagnostic and alert channels deduplicate and never turn a missing or single ridge into a warning', () => {
  const warning = { ...e, anom: ['sampled-scene-fringe'] };
  for (const row of [e, warning, { ...warning, jetMotion: motion }]) {
    const tally = visualAlerts(date, [row], config);
    assert.deepEqual([tally.flagged, tally.groups.length, tally.groups[0].rows.length], [1, 1, 1]);
    assert.equal(join([row]).caught, 'partly');
  }
  for (const ridges of [0, 1]) {
    const row = { ...e, jetMotion: { ...motion, fringe: { ...fringe, ridges } } };
    assert.equal(visualAlerts(date, [row], config).flagged, 0);
    const n = join([row]);
    assert.equal(n.caught, 'no');
    assert.ok(report(n, [row]).rows[0].checks[0].detail.includes(ridges + '/18 patches'));
  }
  const exit = { ...warning, reason: 'pagehide', hidden: true, hand: true };
  const separate = visualAlerts(date, [exit], config);
  assert.equal(separate.flagged, 0);
  assert.equal(separate.atExit.flagged, 1);
  assert.equal(join([exit]).episodeId, undefined);
  for (const row of [{ ...warning, print: 'chain' }, { ...warning, frames: 0 }, { ...warning, hidden: true }])
    assert.equal(visualAlerts(date, [row], config).flagged, 0);
});

test('a later comparison needs the original zoom, look, color settings and gesture', () => {
  const original = { ...e, jetMotion: motion };
  const n = join([original]);
  const compare = patch => returnMeasurement(n, original, [{ ...e, id: 7, ...patch }], gestureOf(n, original));
  assert.equal(compare({}).episodeId, 7);
  assert.match(compare({ jetsZoomChanged: true }).detail, /scale varied/);
  for (const patch of [{ zoom: 1 }, { jetsLook: 'fill' }, { url: 'tc=other' }, { act: 'play' },
    { jetMotion: motion }, { hidden: true }, { frames: 0 }]) assert.equal(compare(patch).episodeId, null);
  assert.equal(n.caught, 'no');
});

test('spoken and pinned fringing reports keep independent blur and ghost observations', () => {
  const row = { ...e, hand: true, barGrade: 'blurry', regionPpt: { center: 2.25 },
    ghostFrames: 2, ghostSamples: 30, jetMotion: { ...motion, fringe, bands: wide } };
  const words = 'I see fringing artifacts in the Jets. The center is blurry and I see ghosting.';
  const [typed] = joinNotes([{ id: 'n-1215-100000-1', ts, source: 'typed', reportKind: 'visual',
    text: words + ' [Jets](https://yaroslavvb.github.io/orbiflow/#' + url + ')',
    pin: { id: row.id, build: row.build } }], [row], config);
  for (const n of [join([row], 'Feedback for Orbiflow. ' + words), typed]) {
    assert.equal(n.episodeId, row.id, n.why);
    const { checks } = report(n, [row]).rows[0];
    assert.equal(checks.length, 5);
    assert.match(checks.find(m => m.label === 'dye spacing at center').detail, /center 2\.25 backing/);
    assert.match(checks[0].detail, /2\/18 patches/);
    assert.match(checks[1].detail, /3\/16 profiles/);
    assert.match(checks.find(m => m.label === 'blur detector').detail, /bar read blurry.*center 2\.25/);
    assert.match(checks.find(m => m.label === 'ghosting detector').detail, /2 ghost frames/);
    const later = { ...row, id: 8, jetsZoomChanged: true };
    const m = returnMeasurement(n, row, [later], null);
    assert.equal(m.episodeId, later.id);
    assert.equal(m.also.find(x => x.label === 'dye spacing at center').episodeId, null);
    assert.equal(m.also.find(x => x.label === 'blur detector').episodeId, null);
    assert.equal(m.also.find(x => x.label === 'ghosting detector').episodeId, later.id);
  }
});

test('fringing alone cannot borrow another warning, but an explicit seam or jerk gets its own check', () => {
  const row = { ...e, anom: ['center-seam', 'blank-screen'], intMax: 166 };
  const checks = words => report(join([row], 'Feedback for Orbiflow. The Jets have ' + words), [row]).rows[0].checks;
  for (const words of ['fringing.', 'fringing artifacts.', 'fringing along the edges.'])
    assert.equal(checks(words).length, 2, words);
  assert.match(checks('fringing and a seam.').find(m => m.label === 'seam or stray-ink detector').detail, /center-seam/);
  const mixed = checks('fringing artifacts and obvious skips.');
  assert.ok(mixed.some(m => m.label === 'paired browser timestamps' && m.detail === null));
  assert.ok(mixed.some(m => m.label === 'page draw intervals' && m.detail.includes('166 ms')));
  assert.ok(!mixed.some(m => /artifact|seam/.test(m.label)));
});

test('wide contours survive full, compact and saved telemetry without filling absent or invalid samples', () => {
  for (const solver of ['sphere', 'flat', 'hyperbolic', 'mixed']) {
    const base = { ...motion, solver, fringe };
    for (const bands of [wide, zero]) {
      const m = { ...base, bands: { ...bands, pixels: [2] } };
      for (const raw of [{ diagnostics: { jetMotion: m } }, { jetMotion: m }]) {
        const row = slim(raw, config);
        assert.deepEqual(row.jetMotion, sanitizeJetMotion(m));
        assert.deepEqual(row.jetMotion, { ...base, bands });
        assert.deepEqual(slim(row, config).jetMotion, row.jetMotion);
        assert.ok(jetMotionEvidence(row.jetMotion).includes(bands.matched + '/16 profiles'));
      }
    }
    for (const bands of [undefined, null, { ...wide, profiles: 17 }, { ...wide, matched: 2 },
      { ...wide, longestSpanPx: 32 }]) {
      const m = { ...base, bands };
      assert.deepEqual(slim({ jetMotion: m }, config).jetMotion, base);
      assert.deepEqual(sanitizeJetMotion(m), base);
    }
  }
  assert.match(jetMotionEvidence({ ...motion, bands: wide }), /3\/16 profiles.*adjacent scene comparisons unmeasured/);
});

test('n-1215-171951-1 keeps the old narrow zero and looks for wider contours on later matching zooms', () => {
  const when = Date.parse('2026-12-15T17:19:51-08:00');
  const hash = 'k=**&e=2&print=jets&tc=p3.021.102.012_t6.0.0.1&v=-1.680952_0.1167876_0&z=2.124';
  const note = { id: 'n-1215-171951-1', ts: when, source: 'typed', reportKind: 'visual',
    text: 'When I zoom in on this one [six-phase Jets](https://yaroslavvb.github.io/orbiflow/#' + hash +
      '), There are initially fringing artifacts. Figure out the root cause and solve it.',
    pin: { id: 22903, build: '79b71dc' } };
  const original = { ...e, ...note.pin, ts: when, sig: '**', url: hash, zoom: 2.12, jetsZoomChanged: true,
    hand: true, jetMotion: { ...motion, fringe: { patches: 4608, ridges: 0, peak: 0 } } };
  const [n] = joinNotes([note], [original], config);
  assert.equal(n.episodeId, 22903, n.why);
  assert.equal(n.caught, 'no');
  assert.match(n.why, /0\/4608 patches.*Wider bands unmeasured/);
  const [narrow, broad] = report(n, [original]).rows[0].checks;
  assert.match(narrow.detail, /0\/4608 patches.*2\.124/);
  assert.equal(broad.detail, null);
  const later = { ...original, ts: when + 60000, id: 23000, build: 'abcdef2', jetMotion: { ...motion, bands: wide } };
  const compare = rows => returnMeasurement(n, original, rows, gestureOf(n, original));
  const independent = compare([{ ...later, id: 22998, jetMotion: { ...motion, bands: zero } },
    { ...later, id: 22999, jetMotion: { ...motion, fringe } }, later]);
  assert.equal(independent.episodeId, 22999);
  assert.equal(independent.also[0].episodeId, 23000);
  assert.match(independent.also[0].detail, /3\/16 profiles.*16 scene px.*2\.124.*scale varied/);
  for (const patch of [{ act: 'play' }, { jetsLook: 'fill' }, { visiblePanes: 'surface' },
    { url: hash.replace('2.124', '2.123') }, { url: hash.replace('t6', 't2') }])
    assert.equal(compare([{ ...later, ...patch }]).also[0].episodeId, null);
});

test('aligned bands stay measurements, independent of bright ridge warnings and other counters', () => {
  const visit = bands => ({ ...e, jetMotion: { ...motion, bands } });
  for (const bands of [zero, { ...wide, matched: 2, longestSpanPx: 8 }, wide, { ...wide, matched: 4, longestSpanPx: 24 }]) {
    const row = visit(bands), n = join([row]);
    assert.equal(n.caught, 'no');
    assert.ok(n.why.includes(bands.matched + '/16 profiles'));
    const [narrow, broad] = report(n, [row]).rows[0].checks;
    assert.equal(narrow.detail, null);
    assert.ok(broad.detail.includes(bands.matched + '/16 profiles'));
    const tally = visualAlerts(date, [row], config);
    assert.equal(tally.flagged, 0);
    assert.equal(tally.measuredOnly, Number(bands.longestSpanPx >= 16));
  }
  const row = visit(wide);
  const both = { ...row, jetMotion: { ...row.jetMotion, fringe } };
  const hits = visualAlerts(date, [both], config);
  assert.deepEqual([hits.flagged, hits.measuredOnly, hits.groups.length], [1, 0, 2]);
  assert.match(hits.groups.find(g => !g.alert).rows[0].detail, /3\/16 profiles/);
  assert.equal(join([both]).caught, 'partly');
  assert.equal(visualAlerts(date, [{ ...row, skips: 1 }], config).withCounters.measuredOnly, 1);
  assert.equal(visualAlerts(date, [{ ...row, reason: 'pagehide', hidden: true, hand: true }], config).atExit.measuredOnly, 1);
  for (const patch of [{ visiblePanes: 'surface' }, { hidden: true }, { frames: 0 }, { print: 'clocks' }, { surfaceMixed: true }])
    assert.equal(visualAlerts(date, [{ ...row, ...patch }], config).groups.length, 0);
  for (const visiblePanes of ['unknown', 'mixed']) {
    const [group] = visualAlerts(date, [{ ...row, visiblePanes }], config).groups;
    assert.equal(group.alert, false);
    assert.match(group.label, /Pane visibility unconfirmed/);
    assert.match(group.rows[0].detail, /Repeated bands/);
  }
});

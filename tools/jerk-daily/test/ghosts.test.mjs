// Ghosts (DESIGN-v3 §7): the top line's ghost count differenced within a page session, the rate per 1000 frames, the
// ghost family's firings, and how a note that says ghosting is judged by v2's visualCheck: caught, partly, missed, the
// meter as the subject of a miss, too few windows, and a request for a test that is neither. Synthetic only: every
// note here is made up, and the episodes are invented in the shape of the store's rows.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { zonedMs } from '../lib/day.mjs';
import { slim } from '../lib/telemetry.mjs';
import {
  faceGhostCount, withGhosts, ghostPer1k, ghostSummary, MIN_GHOST_FRAMES, visualBaselines, joinNotes, classify,
  ruleCaughtJerk, VISUAL_FAMILIES,
} from '../lib/notes.mjs';
import { noteState, isMissed, isDetectorNote, fixQueue } from '../lib/score.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const config = JSON.parse(readFileSync(join(ROOT, 'config.json'), 'utf8')); // public config only, never ~/.config
const TZ = config.day.tz;
const MIN = 60_000;
const T = (hh, mm, ss = 0, date = '2026-12-10') => zonedMs(date, hh, mm, TZ) + ss * 1000;
const face = (ghosts, o = {}) => `60 fps · 60 Hz · ${o.skips ?? 0} skips · ${o.pops ?? 0} pops · sharp${ghosts ? ` · ${ghosts} ${ghosts === 1 ? 'ghost' : 'ghosts'}` : ''} · HQ`;
let seq = 0;
// a slim episode ending at `ts`, one he was there for unless `attended: false`; `markFace` is the top line's text
const ep = (devKey, ts, o = {}) => {
  const e = {
    id: o.id ?? `g-${++seq}`, ts, dur: 12_000, devKey, dev: `${devKey} · Chrome 158`, devId: `dev_test_${devKey}`, build: 'b-test',
    sig: '433', print: 'clocks', chart: 'uhp', mode: 'flat', act: 'play', acts: ['play'], frames: 720, skips: 0, counted: 0, pops: 0,
    popKinds: {}, fid: 'sharp', fidGrade: 'sharp', ghostGrade: 'none', anom: [], reason: 'burst', focused: true, hidden: false,
    sleep: false, sess: `s-${devKey}`, attended: true, markFace: face(0), ...o,
  };
  if (!('view' in o)) e.view = [e.sig, e.print, e.chart].filter(Boolean).join(' · ');
  return e;
};
// Ordinary windows of a device over the week before: one attended episode every 20 minutes, each in a session of its
// own, its top line at `ghosts` per episode (a few: the device's usual).
const ordinary = (devKey, n, o = {}) => Array.from({ length: n }, (_, i) => ep(devKey, T(9, 0, 0, '2026-12-08') + i * 20 * MIN,
  { sess: `o-${devKey}-${i}`, markFace: face(o.ghosts ?? 2), ghostGrade: o.grade?.(i) ?? 'none', sig: '2223', print: 'jets', chart: 'disc', ...o.extra }));
const note = (text, ts) => ({ id: `n-${ts}`, ts, pt: '', text });
const OPTS = { caughtJerk: ruleCaughtJerk, baselines: {} };
const join1 = (text, eps, ts, history = eps) => {
  const out = joinNotes([note(text, ts)], eps, config, { ...OPTS, visualBaselines: visualBaselines(history, config) });
  assert.equal(out.length, 1, `one joined note for: ${text}`);
  return out[0];
};

// ---------- the count, the differencing, the rate ----------

test("faceGhostCount reads the top line's \"N ghosts\": a face without it is 0, no face is unknown", () => {
  assert.equal(faceGhostCount({ markFace: '60 fps · 60 Hz · 4 skips · 12 pops · sharp · 178 ghosts · HQ' }), 178);
  assert.equal(faceGhostCount({ markFace: '60 fps · 120 Hz · 0 skips · 0 pops · soft · 1 ghost · HQ' }), 1);
  assert.equal(faceGhostCount({ face: '58 fps · 60 Hz · 9 skips · 2 pops · sharp · 1,599 ghosts · HQ' }), 1599, 'slim keeps the face as `face`');
  assert.equal(faceGhostCount({ markFace: '— fps · 60 Hz · 0 skips · 0 pops · sharp · HQ' }), 0, 'the part shows only above 0');
  assert.equal(faceGhostCount({}), null);
  assert.equal(faceGhostCount({ markFace: '' }), null);
  assert.equal(faceGhostCount({ faceGhosts: 7, markFace: face(99) }), 7, 'a count slim already parsed comes first');
});

test('withGhosts differences the count within a page session: any drop is a restart (90 then 10 gives 10)', () => {
  const t = T(15, 0);
  const eps = [
    ep('ipad', t + 30_000, { id: 'b', markFace: face(10) }), // after a drop: the meter was reset (a chart switch)
    ep('ipad', t, { id: 'a', markFace: face(90) }),
    ep('ipad', t + 60_000, { id: 'c', markFace: face(25) }),
    ep('ipad', t + 90_000, { id: 'd', markFace: face(0) }), // reset again, nothing since
    ep('ipad', t + 120_000, { id: 'e', markFace: undefined }), // no face: unknown
    ep('ipad', t + 10_000, { id: 'x', sess: 's-other', markFace: face(40) }), // another session, its own count
    ep('ipad', t + 20_000, { id: 'y', sess: '', markFace: face(40) }), // no session: cannot difference
  ];
  const by = Object.fromEntries(withGhosts(eps).map((e) => [e.id, e.ghostFrames]));
  assert.deepEqual(by, { a: 90, b: 10, c: 15, d: 0, e: null, x: 40, y: null });
  assert.ok(!('ghostFrames' in eps[0]), 'copies: the episodes given are not changed');
  const already = [{ id: 'k', ghostFrames: 3, ts: t }];
  assert.equal(withGhosts(already)[0], already[0], 'episodes that carry the count already are taken as given');
});

test('a direct episode count wins even across legacy faces, resets and missing sessions', () => {
  const at = T(12, 10);
  const direct = (i, n, count, opts = {}) => ({
    ...ep('m5', at + i * 1000, { markFace: face(n), ghostFrames: count, ghostSamples: 143 }), ...opts,
  });
  const old = (i, n) => ep('m5', at + i * 1000, { markFace: face(n) });
  const rows = [old(0, 90), direct(1, 105, 3), old(2, 107), direct(3, 12, 0), old(4, 17),
    direct(5, 18, 4, { sess: '', markFace: null }), direct(6, 20, 0, { ghostSamples: 0 }),
    old(7, 21), direct(8, 28, 7, { ghostLostDetail: true }), old(9, 31)];
  const result = withGhosts(rows);
  assert.deepEqual(result.map(r => r.ghostFrames), [90, 3, 2, 0, 5, 4, null, 1, null, 3]);
  assert.equal(rows[8].ghostFrames, 7, 'do not erase the original count when a rate is unavailable');
  assert.equal(ghostPer1k(rows[3]), 0);
  assert.equal(ghostPer1k(rows[6]), null);
  assert.equal(ghostPer1k(rows[8]), null);
  const summary = ghostSummary(rows, config).devices.m5;
  assert.equal(summary.read, 8 * 720);
  assert.equal(summary.ghostFrames, 108);
});

test('generator draw counts accompany the matching note without changing the ghost verdict', () => {
  const t = T(12, 20);
  const g = { samples: 21, drawn: 16, empty: 4, sharp: 11, exposed: 3, ghostFrames: 5 };
  const window = { ghostFrames: 12, ghostSamples: 120 };
  const rec = slim({ frames: 720, fidelity: { ...window, generatorMarks: { ...g, extra: 'discard' } } }, config);
  assert.deepEqual(rec.generatorMarks, g);
  assert.deepEqual(slim(rec, config).generatorMarks, g);
  for (const bad of [{ samples: 0 }, { drawn: 20 }, { sharp: 16 }, { ghostFrames: 12 }, { exposed: null }]) {
    assert.equal(slim({ ...window, generatorMarks: { ...g, ...bad } }, config).generatorMarks, undefined);
  }
  const note = 'Feedback for Orbiflow. I see ghosting around the generators.';
  const match = ep('m5', t, { id: 'g-441', ...window, generatorMarks: g });
  const result = join1(note, [match], t);
  assert.match(result.why, /Generator marks in episode g-441 .*16 draws, 4 empty, 1 unverified.*11 sharp over blur.*risk on 5/);
  const older = join1(note, [{ ...match, generatorMarks: undefined }], t);
  assert.doesNotMatch(older.why, /Generator marks in episode/);
  assert.equal(older.caught, result.caught);
});

test('a generator visibility complaint stays open across draws, culling, missing samples and unrelated ghost alerts', () => {
  const t = T(12, 20);
  const row = ep('ipad', t, { id: 123, act: 'turn', acts: ['turn'], print: 'jets', chart: 'globe',
    sig: '*432', ghostSamples: 20, ghostFrames: 8, anom: ['generator-ghosting'], pops: 13 });
  const text = "Feedback for Orbiflow. When I'm spinning, sometimes we feel the generators turn off.";
  for (const [drawn, empty] of [[20, 0], [0, 20], [18, 1], [0, 0]]) {
    const generatorMarks = { samples: 20, drawn, empty, exposed: 0, sharp: 0, ghostFrames: 0 };
    const n = join1(text, [{ ...row, generatorMarks }], t);
    assert.deepEqual([n.category, n.hints.act, n.caught], ['visual', 'rotate', 'no']);
    assert.ok(n.why.includes(drawn + ' draws, ' + empty + ' empty, ' + (20 - drawn - empty) + ' unverified'));
    const q = fixQueue({ date: '2026-12-10', devices: {}, notes: { items: [n] } }, config)[0];
    assert.match(q.prompt, /Compare visible generator marks.*repro-episode.mjs 123/);
    assert.doesNotMatch(q.prompt, /trace the sync mark/);
  }
  for (const change of [{}, { act: 'play', acts: ['play'], generatorMarks: {
    samples: 20, drawn: 20, empty: 0, exposed: 0, sharp: 0, ghostFrames: 0 } }]) {
    const n = join1(text, [{ ...row, ...change }], t);
    assert.match(n.why, /No generator draw samples for this gesture/);
  }
  assert.equal(classify('The generators turn off.').actHint, null);
  for (const s of ['Please turn off the generators.', 'Can the generators turn off when spinning?',
    'I want the generators to disappear.', 'The generators do not disappear.', 'Turning off generators made it smooth.']) {
    assert.ok(!classify(s).symptoms.includes('generator-visibility'), s);
  }
});

test('the export preserves exact ghost coverage and positive alerts without reviving old totals', () => {
  const rec = { v: 1, ghostSamples: 80, ghostFrames: 0, ghostLostDetail: false, other: 'discard' };
  const e = slim({ frames: 120, fidelity: rec, markFace: face(123), sess: 's-test' }, config);
  for (const row of [e, slim(e, config)]) {
    assert.equal(row.ghostFrames, 0);
    assert.equal(row.ghostSamples, 80);
    assert.equal(row.ghostLostDetail, false);
    assert.equal(row.other, undefined);
    assert.equal(ghostPer1k(row), 0);
  }
  const malformed = slim({ fidelity: { ghostSamples: -1, ghostFrames: '4', ghostLostDetail: 'false' } }, config);
  assert.equal(malformed.ghostSamples, undefined);
  assert.equal(malformed.ghostFrames, undefined);
  assert.equal(malformed.ghostLostDetail, undefined);
  const t = T(12, 20);
  for (const missing of [{ ghostSamples: 0 }, { ghostLostDetail: true }]) {
    const unmeasured = ep('m5', t, { ...missing, ghostFrames: 0, markFace: face(888), anom: ['severe-ghosting'] });
    assert.equal(ghostSummary([unmeasured], config).devices.m5.read, 0);
    const result = join1('Feedback for Orbiflow. I see ghosting.', [unmeasured], t, ordinary('m5', 25, { ghosts: 0 }));
    assert.equal(result.caught, 'yes');
    assert.match(result.why, /severe-ghosting/);
    assert.doesNotMatch(result.why, /888/);
    const noAlert = { ...unmeasured, anom: [], ghostGrade: 'severe' };
    const baseline = ordinary('m5', 25, { ghosts: 0 });
    const missingRate = join1('Feedback for Orbiflow. I see ghosting.', [noAlert], t, baseline);
    assert.equal(missingRate.caught, 'no');
    assert.match(missingRate.why, /no complete ghost reading/);
    assert.equal(visualBaselines([noAlert], config).m5.families.ghost.n, 0);
    const clean = { ...noAlert, ghostSamples: 100, ghostLostDetail: false, ghostGrade: 'none' };
    assert.equal(visualBaselines([clean], config).m5.families.ghost.n, 1);
  }
});

test('slow scrolling and ghosts both need evidence when the words name both', () => {
  const t = T(12, 20);
  const text = 'Feedback for Orbiflow. Scrolling is quite slow on my iPad and I see ghosting.';
  const visual = visualBaselines(ordinary('ipad', 25, { ghosts: 0 }), config);
  const noisy = ep('ipad', t, { act: 'wheel', acts: ['wheel'], ghostSamples: 180, ghostFrames: 44, min1sFps: 60 });
  const report = row => joinNotes([note(text, t)], [row], config, { visualBaselines: visual })[0];
  assert.equal(report(noisy).caught, 'partly');
  assert.match(report(noisy).why, /episode ghost counts/);
  const both = report({ ...noisy, min1sFps: 42 });
  assert.equal(both.caught, 'yes', both.why);
  assert.match(both.why, /42 fps/);
  assert.equal(report({ ...noisy, min1sFps: 42, ghostFrames: 0 }).caught, 'partly');
  assert.equal(report({ ...noisy, ghostFrames: 0 }).caught, 'no');
});

test('ghostPer1k: ghost frames per 1000 frames of the episode, and no rate under 60 frames', () => {
  assert.equal(MIN_GHOST_FRAMES, 60);
  assert.equal(ghostPer1k({ ghostFrames: 30, frames: 600 }), 50);
  assert.equal(ghostPer1k({ ghostFrames: 1, frames: 60 }), 16.7);
  assert.equal(ghostPer1k({ ghostFrames: 5, frames: 59 }), null, 'fewer than 60 frames');
  assert.equal(ghostPer1k({ ghostFrames: null, frames: 600 }), null, 'no count');
  assert.equal(ghostPer1k({ ghostFrames: 0, frames: 600 }), 0);
  assert.equal(ghostPer1k({ ghostFrames: 900, frames: 600 }), 1000, 'a count past the episode (a session begun before the day) is every frame');
});

test("the ghost family's firings are the rate plus one per ghosting anomaly kind; no family counts a grade", () => {
  assert.equal(VISUAL_FAMILIES.ghost.rate, true);
  assert.deepEqual(VISUAL_FAMILIES.ghost.anom, ['severe-ghosting', 'moderate-ghosting', 'generator-ghosting'], 'the kinds stay v2\'s: no new kind');
  for (const [k, f] of Object.entries(VISUAL_FAMILIES)) assert.ok(!('graded' in f), `${k}: the grade clause is gone`);
  // the baselines count the same quantity: an ordinary window of 600 frames with 6 ghost frames fires 10
  const week = ordinary('ipad', 30, { ghosts: 6, extra: { frames: 600 } });
  const vb = visualBaselines(week, config);
  assert.equal(vb.ipad.windows, 30);
  assert.deepEqual(vb.ipad.families.ghost, { n: 30, p50: 10, p75: 10, share: 1 });
  // a grade alone fires nothing
  const graded = visualBaselines(ordinary('m5', 30, { ghosts: 0, grade: () => 'severe' }), config);
  assert.deepEqual(graded.m5.families.ghost, { n: 30, p50: 0, p75: 0, share: 0 });
  assert.deepEqual(graded.m5.ghostGrade, { n: 30, share: 1 });
});

test('ghostSummary: his use, ghost frames per 1000 read frames by device and by view, with the worst grade', () => {
  const t = T(15, 0);
  const eps = [
    ep('m5', t, { sess: 'm', markFace: face(4), frames: 2000, ghostGrade: 'mild' }),
    ep('m5', t + MIN, { sess: 'm', markFace: face(6), frames: 2000, ghostGrade: 'moderate' }), // 2 more
    ep('m5', t + 2 * MIN, { sess: 'n', markFace: undefined, frames: 1000 }), // not read: frames only
    ep('m5', t + 3 * MIN, { sess: 'k', markFace: face(50), attended: false }), // nobody there: not his use
    ep('pixel9', t, { sess: 'p', markFace: face(3), frames: 40 }), // too few frames for a rate
    ep('other', t, { sess: 'z', markFace: face(500) }), // a stranger
  ];
  const g = ghostSummary(eps, config);
  assert.deepEqual(Object.keys(g.devices).sort(), ['m5', 'pixel9']);
  assert.deepEqual(g.devices.m5, { episodes: 3, frames: 5000, read: 4000, ghostFrames: 6, per1k: 1.5, grade: 'moderate', gradedShare: 0.333 });
  assert.equal(g.devices.pixel9.per1k, null, 'fewer than 60 read frames: no rate');
  assert.equal(g.views['433 · clocks · uhp'].m5.ghostFrames, 6);
  // one page's episodes only
  const page = ghostSummary([ep('m5', t, { sess: 'q', markFace: face(9), pageKey: 'old' }), ep('m5', t, { sess: 'r', markFace: face(3), pageKey: 'orbiflow' })], config, { pageKey: 'orbiflow' });
  assert.equal(page.devices.m5.ghostFrames, 3);
});

test('ghostSummary and the baseline use only usable grades, including legacy grades without a sample count', () => {
  const t = T(15, 0);
  const missing = [
    ep('m5', t, { ghostSamples: 0, ghostGrade: 'severe' }),
    ep('m5', t + MIN, { ghostSamples: 24, ghostLostDetail: true, ghostGrade: 'severe' }),
    ep('m5', t + 2 * MIN, { ghostGrade: '' }),
    ep('m5', t + 3 * MIN, { ghostGrade: 'unknown' }),
  ];
  const legacy = ep('m5', t + 4 * MIN, { ghostGrade: 'moderate' });
  const clean = ep('m5', t + 5 * MIN, { ghostSamples: 80, ghostFrames: 0, ghostGrade: 'none' });
  for (const [rows, grade, share] of [
    [[], null, null], [[clean], 'none', 0], [[legacy], 'moderate', 1], [[legacy, clean], 'moderate', 0.5],
  ]) {
    const episodes = [...missing, ...rows];
    const summary = ghostSummary(episodes, config);
    for (const g of [summary.devices.m5, summary.views['433 · clocks · uhp'].m5]) {
      assert.equal(g.episodes, episodes.length);
      assert.equal(g.grade, grade);
      assert.equal(g.gradedShare, share);
    }
    assert.deepEqual(visualBaselines(episodes, config).m5.ghostGrade, { n: rows.length, share });
  }
});

test('ghostSummary leaves out what the skip score leaves out whole: another app, a local copy, the page asleep', () => {
  const t = T(16, 0);
  const eps = [
    ep('m5', t, { sess: 'a', markFace: face(5), frames: 1000 }), // counted
    ep('m5', t + MIN, { sess: 'b', markFace: face(40), frames: 1000, app: 'some-other-app' }),
    ep('m5', t + 2 * MIN, { sess: 'c', markFace: face(40), frames: 1000, host: 'local' }),
    ep('m5', t + 3 * MIN, { sess: 'd', markFace: face(40), frames: 1000, sleep: true }),
    ep('m5', t + 4 * MIN, { sess: 'e', markFace: face(40), frames: 1000, reason: 'idle-sleep' }),
  ];
  const g = ghostSummary(eps, config);
  assert.deepEqual(g.devices.m5, { episodes: 1, frames: 1000, read: 1000, ghostFrames: 5, per1k: 5, grade: 'none', gradedShare: 0 });
});

// ---------- a note that says ghosting, through v2's visualCheck ----------

// An afternoon on the iPad shaped like his 15:15 note of Fri 11 Dec 2026 (the clocks at a high pace, the top line at
// 160, 879 and 1,599 ghosts), against a week of ordinary windows; the words are made up.
const SAYS_GHOSTS = 'Requests for Orbiflow. On the iPad the clocks leave ghost copies behind them while they turn.';
const afternoon = (counts) => counts.map((c, i) => ep('ipad', T(15, 15, 23 + 12 * i), { sess: 's-pm', markFace: face(c), ghostGrade: c ? 'severe' : 'none' }));

test('a ghosting note on the iPad shaped like 15:15 reads caught: the top line counted far past the usual', () => {
  const week = ordinary('ipad', 30, { ghosts: 2 });
  const day = afternoon([160, 879, 1599]);
  const n = join1(SAYS_GHOSTS, day, T(15, 16), [...week, ...day]);
  assert.equal(n.category, 'visual');
  assert.equal(n.devKey, 'ipad');
  assert.equal(n.caught, 'yes', n.why);
  assert.match(n.why, /^the top line's ghost count: 1,599 ghost frames in 2,160 frames of 3 episodes in the 9 minutes around the note: [\d.]+, more than the iPad's 75th percentile of 2.8/);
  assert.equal(noteState(n), 'caught');
});

test('the same note with a quiet meter reads missed', () => {
  const week = ordinary('ipad', 30, { ghosts: 2 });
  const day = afternoon([0, 0, 0]);
  const n = join1(SAYS_GHOSTS, day, T(15, 16), [...week, ...day]);
  assert.equal(n.caught, 'no', n.why);
  assert.match(n.why, /^no ghosting detector fired in the 9 minutes around the note/);
  assert.ok(isMissed(n));
});

test('one moderate episode at the device\'s usual share never reads caught; on a device where a grade is rare it is partly at most', () => {
  const text = 'Feedback for Orbiflow, on the laptop I see a ghost of the jets in the disc.';
  const quietDay = (devKey, grade) => [ep(devKey, T(12, 9), { sess: `d-${devKey}`, sig: '3333', print: 'jets', chart: 'disc', ghostGrade: grade, markFace: face(0) })];
  // the laptop grades half of its episodes moderate or worse (the M5 graded 52 % in the store): no
  const usual = quietDay('m5', 'moderate');
  const m5 = join1(text, usual, T(12, 10), [...ordinary('m5', 30, { ghosts: 0, grade: (i) => (i % 2 ? 'moderate' : 'none') }), ...usual]);
  assert.equal(m5.caught, 'no', m5.why);
  // a device that grades under 10 % moderate or worse (the Pixel 9 graded 4.2 %): the nearest episode on the view he
  // named, graded moderate, is weak evidence: partly, never yes
  const p9text = 'Feedback for Orbiflow, on the Pixel nine I see a ghost of the jets in the disc.';
  const rare = quietDay('pixel9', 'severe');
  const p9 = join1(p9text, rare, T(12, 10), [...ordinary('pixel9', 30, { ghosts: 0, grade: (i) => (i === 0 ? 'moderate' : 'none') }), ...rare]);
  assert.equal(p9.caught, 'partly', p9.why);
  assert.match(p9.why, /the nearest episode on the view he named \(3333 · jets · disc\) graded its ghosting severe at 12:09, on the Pixel 9\. Only 6% of its usable grades were moderate or severe\. This is weak evidence/);
  // ... but only on the view he named
  const elsewhere = [ep('pixel9', T(12, 9), { sess: 'e', sig: '2223', print: 'pebbles', chart: 'plane', ghostGrade: 'severe', markFace: face(0) })];
  const p9b = join1(p9text, elsewhere, T(12, 10), [...ordinary('pixel9', 30, { ghosts: 0, grade: (i) => (i === 0 ? 'moderate' : 'none') }), ...elsewhere]);
  assert.equal(p9b.caught, 'no-telemetry', p9b.why);
  assert.equal(p9b.episodeId, undefined);
});

test('"the ghosts didn\'t show it" and "the ghost count didn\'t show it", with ghosts in the window: missed, a detector bug', () => {
  for (const said of ['the ghosts didn\'t show it', 'the ghost count didn\'t show it', 'the meter did not catch them', 'the telemetry never counted that']) {
    const text = `Requests for Orbiflow. The clocks smear into ghost copies on the iPad, and ${said}.`;
    const c = classify(text);
    assert.equal(c.meterMissedClaim, true, said);
    const week = ordinary('ipad', 30, { ghosts: 2 });
    const day = afternoon([160, 879, 1599]);
    const n = join1(text, day, T(15, 16), [...week, ...day]);
    assert.equal(n.caught, 'no', said);
    assert.equal(n.detectorBug, true, said);
    assert.match(n.why, /^he says the meter did not show it: a detector bug; around it: /, said);
    assert.ok(isMissed(n) && isDetectorNote(n), said);
  }
  // a sentence whose subject is not the meter is no claim
  assert.equal(classify('Requests for Orbiflow. The ghost copies on the iPad, the clocks didn\'t show it before.').meterMissedClaim, false);
});

test('a device with fewer than 20 windows gives partly at most, however much the top line counted', () => {
  const few = ordinary('ipad', 5, { ghosts: 2 });
  const day = afternoon([160, 879, 1599]);
  const n = join1(SAYS_GHOSTS, day, T(15, 16), [...few, ...day]);
  assert.equal(n.caught, 'partly', n.why);
  assert.match(n.why, /too few windows on the iPad to know its usual rate/);
});

test('a request for an overnight test, shaped like the 16:12 note, stays a feature and is in neither list', () => {
  // invented words, in the shape of a request: a nightly run on every device, to look for ghosting and jerk at a fast Play
  const text = 'Feedback for Orbiflow. I would like a nightly test on all my devices while they charge, to look for ghosting and jerking when Play runs four times faster, so I can keep working on getting rid of them.';
  const c = classify(text);
  assert.equal(c.category, 'feature');
  assert.ok(c.symptoms.includes('asks-for-a-test'), c.symptoms.join(' '));
  const day = afternoon([160, 879, 1599]);
  const n = join1(text, day, T(15, 16), [...ordinary('ipad', 30, { ghosts: 2 }), ...day]);
  assert.equal(n.request, true);
  assert.equal(n.category, 'feature');
  assert.equal(noteState(n), 'request');
  assert.ok(!isMissed(n), 'not missed');
  assert.ok(!['caught', 'partly'].includes(noteState(n)), 'not caught');
  assert.match(n.why, /neither caught nor missed/);
});

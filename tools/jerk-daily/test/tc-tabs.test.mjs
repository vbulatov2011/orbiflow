// Both switch directions, button positions with and without extra rows,
// drawing and settled recordings, missed samples and unrelated warnings.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadConfig } from '../lib/day.mjs';
import { slim } from '../lib/telemetry.mjs';
import { classify, joinNotes, collectorShape } from '../lib/notes.mjs';
import { judgements } from '../lib/verdicts.mjs';
import { visualAlerts } from '../lib/visual-alerts.mjs';
import { reportCoverage } from '../lib/report-coverage.mjs';
import { fixQueue } from '../lib/score.mjs';

const config = loadConfig(undefined, null);
const date = '2026-12-14', ts = Date.parse('2026-12-15T04:36:59Z');
const text = 'Feedback to OrbiFlow. When I switch between time and color dialog, it jumps up and down because the Any permutation checkbox takes an extra line.';
const note = { id: 'n-1214-203659', ts, text };
const shift = { checked: 2, jumps: 1, maxPx: 33 };
const still = { checked: 1, jumps: 0, maxPx: 1 };
const ep = { id: 1, ts, dur: 100, app: 'orbiflow', pageKey: 'orbiflow', host: 'github-pages', build: '1234abc',
  devKey: 'pixel10', dev: 'Pixel 10 · Chrome', browser: 'Chrome', sig: '442', print: 'jets', chart: 'disc',
  frames: 0, act: 'tc-tab', skips: 0, pops: 0, attended: true, focused: true, anom: [] };
const draw = { ...ep, id: 2, frames: 90, act: 'play', skips: 18, pops: 6,
  popKinds: { 'visual-jump': 6 }, anom: ['feature-label-jump', 'visual-stall', 'viewport-clip'] };
const join = (episodes, words = text) => joinNotes([{ ...note, text: words }], episodes, config)[0];
const coverage = (n, episodes) => reportCoverage(date, [n], episodes, { rows: [] }, config).rows[0];

test('Time + Color control movement outranks permutation language and stays out of picture meters', () => {
  for (const words of [text, 'Please make sure the Time + Color tabs stay at the same height vertically.',
    'Switch between time and color, and the tabs stay at the same height vertically.',
    'When I switch from Colour to Time the tabs move down.', 'The Time plus Color pop-up shifts vertically.']) {
    const c = classify(words);
    assert.equal(c.category, 'visual', words);
    assert.ok(c.symptoms.includes('tc-tab-jump'), words);
    assert.equal(c.actHint, 'tc-tab');
    assert.deepEqual(judgements({ text: words }), []);
  }
  for (const words of ['The Any permutation checkbox takes another line.', 'The Time + Color tabs no longer jump.',
    'Time + Color tabs stay at the same height now.', 'Time and color dialog. The picture jumps up and down.',
    'Time and color. My browser tab switched.', 'The Time + Color tabs do not move up.'])
    assert.ok(!classify(words).symptoms.includes('tc-tab-jump'), words);
});

test('archive keeps validated tab checks on full, compact and reread zero-frame episodes', () => {
  for (const tcTabs of [shift, still]) {
    const raw = { ...tcTabs, stray: 'unused' };
    for (const payload of [{ diagnostics: { tcTabs: raw } }, { tcTabs: raw }]) {
      const e = slim({ ...ep, ...payload }, config);
      assert.deepEqual(e.tcTabs, tcTabs);
      assert.deepEqual(slim(e, config).tcTabs, tcTabs);
      assert.deepEqual(collectorShape(e, config).tcTabs, tcTabs);
    }
  }
  for (const tcTabs of [undefined, {}, { ...shift, jumps: 3 }, { ...still, maxPx: 2 }, { ...shift, checked: 0 }])
    assert.equal(slim({ ...ep, tcTabs }, config).tcTabs, undefined);
});

test('an old drawing supplies no switch measurement and the queue asks to verify the controls', () => {
  for (const e of [draw, { ...draw, act: 'tc-tab' }]) {
    const n = join([e]);
    assert.deepEqual([n.category, n.caught], ['visual', 'no']);
    assert.match(n.why, /No matching Time \+ Color tab position measurement/);
    const report = reportCoverage(date, [n], [e], { rows: [] }, config);
    assert.deepEqual(report.rows[0].checks, [{ label: 'Time + Color tab position', detail: null }]);
    const [task] = fixQueue({ date, devices: {}, notes: { items: [n] }, reportCoverage: report }, config);
    assert.match(task.title, /Time \+ Color tab shift/);
    assert.match(task.prompt, /Compare tab positions in CSS pixels/);
    assert.doesNotMatch(task.prompt, /trace the sync mark|per 1000 frames beside/);
  }
});

test('choose the closest visible switch, never the loudest warning or the most active picture', () => {
  const jump = { ...ep, id: 3, ts: ts - 5000, tcTabs: shift };
  const quiet = { ...ep, ts: ts - 1000, tcTabs: still };
  for (const checked of [jump, { ...jump, frames: 90, act: 'play', acts: ['play', 'tc-tab'] },
    { ...jump, act: 'ambient', devKey: 'ipad', devModel: 'M4' }]) {
    const eps = [draw, checked];
    const n = join(eps);
    assert.deepEqual([n.episodeId, n.caught, n.evidenceEpisodes], [3, 'yes', [3]]);
    assert.match(n.why, /1 of 2 switches.*33 CSS px/);
    assert.match(coverage(n, eps).checks[0].detail, /33 CSS px/);
  }
  const eps = [draw, quiet, jump];
  const n = join(eps);
  assert.deepEqual([n.episodeId, n.caught], [1, 'no']);
  assert.match(coverage(n, eps).checks[0].detail, /0 of 1 switch/);
  for (const patch of [{ hidden: true }, { focused: false }, { surfaceMixed: true },
    { attended: false }, { ts: ts - 31000 }, { devKey: 'ipad' }, { print: 'chain' }]) {
    const row = join([draw, { ...jump, ...patch }], text + ' On my Pixel 10 with Jets.');
    assert.equal(row.caught, 'no', JSON.stringify(patch));
  }
});

test('switch controls stay visible without picture frames or counters, including when the alert was sampled out', () => {
  const warning = { ...ep, anom: ['tc-tab-jump'] };
  for (const e of [warning, { ...warning, tcTabs: shift }, { ...ep, tcTabs: shift }]) {
    const alerts = visualAlerts(date, [e], config);
    assert.deepEqual([alerts.flagged, alerts.groups.length, alerts.groups[0].rows.length], [1, 1, 1]);
    assert.equal(alerts.groups[0].label, 'Time + Color tab shift');
    assert.equal(join([e]).caught, 'yes');
  }
  for (const e of [ep, { ...ep, tcTabs: still }, { ...warning, hidden: true }, { ...warning, attended: false }])
    assert.equal(visualAlerts(date, [e], config).groups.length, 0);
});

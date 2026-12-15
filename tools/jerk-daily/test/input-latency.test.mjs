// Sweep independent handoff and presentation clocks, every pointer kind,
// sealed responses, mixed actions and the collector's two projections.
import assert from 'node:assert/strict';
import test from 'node:test';
import { visit, throughCollector } from '../../../test/support/visual-report.js';
import { pick } from '../../lib/devices.mjs';
import { dayOf, loadConfig } from '../lib/day.mjs';
import { inputLatency } from '../lib/input-latency.mjs';
import { slim } from '../lib/telemetry.mjs';
import { returnMeasurement } from '../lib/return-reading.mjs';
import { visualAlerts } from '../lib/visual-alerts.mjs';

const config = loadConfig(undefined, null);
const alert = e => visualAlerts(dayOf(e.ts, config), [e], config);
const base = { id: 1, ts: Date.parse('2026-12-14T22:32:24Z'), app: 'orbiflow', pageKey: 'orbiflow',
  print: 'jets', chart: 'disc', sig: '642', frames: 60, skips: 0, pops: 0, anom: [],
  host: 'github-pages', act: 'drag', attended: true, focused: true };
const note = { category: 'jerk', symptoms: ['jerk'] };

test('later inputs can peak in different swipes after a fast first interaction', t => {
  const { logger, tick } = visit({ mode: 'pattern' }, { getSync: () => ({ frames: 60, skips: 0 }),
    storage: null, sessionStorage: null, hostname: 'example.github.io', protocol: 'https:' });
  t.after(() => logger.close());
  const target = new EventTarget();
  const { viewport } = pick('ipad-chrome')[0];
  logger.attachGestureCapture({ patternEl: target, getPatternRect: () => ({ top: 0, left: 0, ...viewport }) });
  for (const [ptr, handoff, shown] of [['mouse', 7, 19], ['touch', 88, 105], ['pen', 24, 137]]) {
    const send = (type, x) => target.dispatchEvent(Object.assign(new Event(type), {
      clientX: x, clientY: 100, pointerType: ptr, pointerId: 1,
    }));
    tick(100); send('pointerdown', 20);
    tick(2); send('pointermove', 80);
    const frameDrawnPerfT = tick(2);
    logger.noteFrameRendered({ pane: 'pattern', drawPerfT: frameDrawnPerfT });
    logger.noteFrameHanded({ pane: 'pattern', handoffPerfT: tick(handoff - 4), frameDrawnPerfT });
    logger.noteFrameShown({ pane: 'pattern', shownPerfT: tick(shown - handoff), frameDrawnPerfT });
    tick(1); send('pointerup', 100);
  }
  const sealed = logger.flush('marker');
  const expected = { inputToHandoffMs: 88, inputToShownMs: 137,
    firstDraw: { inputToHandoffMs: 7, inputToShownMs: 19 } };
  assert.deepEqual(inputLatency(sealed), expected);
  for (const compact of [false, true]) {
    const ep = throughCollector(sealed, compact);
    assert.deepEqual(inputLatency(ep), expected);
    const e = { ...slim(slim(ep, config), config), attended: true };
    assert.deepEqual(inputLatency(e), expected);
    const tally = alert(e);
    assert.deepEqual([tally.flagged, tally.timingOnly], [0, 1]);
    const rows = tally.groups.find(g => g.label.startsWith('Input waits')).rows;
    assert.equal(rows.length, 1);
    assert.match(rows[0].detail, /handoff .*88 ms.*7 ms.*browser presentation .*137 ms.*19 ms/);
  }
});

test('a missing first interaction, an explicit unknown and zero are different readings', () => {
  for (const key of ['inputToHandoffMs', 'inputToShownMs']) {
    for (const value of [null, undefined, '51', false, -1, 86400001, Infinity, {}])
      assert.deepEqual(inputLatency({ [key]: value }), {});
    assert.deepEqual(inputLatency({ [key]: 0 }), { [key]: 0 });
    const firstDraw = { [key]: 55 };
    const unknown = { [key]: null, firstDraw };
    assert.deepEqual(inputLatency({ diagnostics: unknown, [key]: 900 }), unknown);
    assert.deepEqual(inputLatency(inputLatency(unknown)), unknown);
    assert.deepEqual(inputLatency({ firstDraw }), { [key]: 55, firstDraw });
    assert.equal(alert({ ...base, [key]: 49.9 }).timingOnly, 0);
    assert.equal(alert({ ...base, [key]: 50 }).timingOnly, 1);
    assert.equal(alert({ ...base, [key]: 80, hidden: true }).timingOnly, 0);
  }
});

test('timing review includes all Pattern pointers, keeping responses without a new move separate', () => {
  for (const ptr of ['mouse', 'touch', 'pen']) for (const events of [0, 3]) {
    const trace = [{ op: 'pointer-motion', kind: 'drag', target: 'pattern', ptr, events, ms: 41, actualMs: 75 }];
    const row = { ...base, trace };
    const result = alert(row);
    assert.deepEqual([result.flagged, result.measuredOnly, result.timingOnly], [0, 0, 1]);
    const [group] = result.groups;
    assert.match(group.label, events ? /Pattern drag/ : /without a new move/);
    assert.ok(group.rows[0].detail.includes(ptr));
    assert.match(group.rows[0].detail, /75 ms.*41 ms to dispatch.*34 ms after dispatch/);
    assert.equal(alert({ ...row, skips: 1 }).withCounters.timingOnly, 1);
    for (const patch of [{ cancelled: true }, { actualMs: 49 }, { target: 'surface' }, { ptr: 'other' }])
      assert.equal(alert({ ...row, trace: [{ ...trace[0], ...patch }] }).groups.length, 0);
  }
});

test('whole-episode clocks cannot stand in for the reported mouse drag or measured presentation pairs', () => {
  const a = { ...base, acts: ['drag', 'wheel'], inputToHandoffMs: 170, inputToShownMs: 185 };
  const b = { ...a, id: 2, inputToHandoffMs: 11, inputToShownMs: 235 };
  const read = returnMeasurement({ ...note, symptoms: ['slow'] }, a, [a, b],
    { input: 'mouse', action: 'mouse drag', matches: () => true });
  const lookup = label => [read, ...read.also].find(x => x.label === label);
  assert.equal(lookup('mouse drag timing').episodeId, null);
  assert.equal(lookup('paired browser timestamps').episodeId, null);
  assert.equal(lookup('input to handoff').episodeId, 1);
  assert.equal(lookup('input to browser presentation').longestWait.episodeId, 2);
  assert.match(lookup('input to browser presentation').detail, /multiple actions.*gesture and display time unknown/);
  const covered = { ...a, visiblePanes: 'surface', dragSubmitMs: { mouse: 80 }, dragResponseOnlyMs: { mouse: 90 } };
  const hidden = returnMeasurement({ ...note, symptoms: ['slow'] }, a, [covered],
    { input: 'mouse', action: 'mouse drag', matches: () => true });
  assert.equal(hidden.episodeId, null);
  assert.equal(hidden.responseOnly, undefined);
  assert.ok(hidden.also.some(p => p.label === 'input to handoff'));
});

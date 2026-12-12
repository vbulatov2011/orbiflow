// dead-presses.test.js — offline unit tests for tools/dead-presses.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isCatalogFalseAlarm,
  extractDeadPresses,
  summarizeDeadPresses,
  formatSummaryText,
} from '../tools/dead-presses.mjs';

test('isCatalogFalseAlarm detects famous-key double-dispatch false alarms only', () => {
  const traceOpen = [
    { op: 'catalog', t: 1000, dt: 0, action: 'open' },
    { op: 'dead-click', t: 1282, dt: 0, id: 'famous-key' },
  ];
  assert.equal(isCatalogFalseAlarm(traceOpen[1], traceOpen), true);

  const traceClick = [
    { op: 'click', t: 500, id: 'famous-key' },
    { op: 'dead-click', t: 785, id: 'famous-key' },
  ];
  assert.equal(isCatalogFalseAlarm(traceClick[1], traceClick), true);

  const traceFar = [
    { op: 'catalog', t: 100, action: 'open' },
    { op: 'dead-click', t: 2500, id: 'famous-key' },
  ];
  assert.equal(isCatalogFalseAlarm(traceFar[1], traceFar), false);

  const otherBtn = [
    { op: 'catalog', t: 1000, action: 'open' },
    { op: 'dead-click', t: 1100, id: 'go2' },
  ];
  assert.equal(isCatalogFalseAlarm(otherBtn[1], otherBtn), false);
});

test('extractDeadPresses filters catalog false alarms, deduplicates noop-clicks, and summarizes groups', () => {
  const episodes = [
    {
      id: 12500,
      buildId: 'oldsha1',
      sig: '532',
      print: 'jets',
      chart: 'globe',
      ip: '198.51.100.1',
      location: 'Secret City',
      trace: [
        { op: 'catalog', t: 1000, action: 'open' },
        { op: 'dead-click', t: 1280, id: 'famous-key' },
      ],
      anomalies: [{ kind: 'dead-click', id: 'famous-key', tRelMs: 1280 }],
    },
    {
      id: 12611,
      buildId: '0572910',
      sig: '22*',
      print: 'clocks',
      chart: 'plane',
      trace: [
        { op: 'noop-click', t: 400, control: 'tc-m', reason: 'none' },
      ],
      anomalies: [
        // Legacy double-logged noop-click with no control field at matching timestamp
        { kind: 'noop-click', tRelMs: 410, reason: 'none' },
      ],
    },
    {
      id: 12612,
      buildId: '0572910',
      sig: '22*',
      print: 'clocks',
      chart: 'plane',
      trace: [
        { op: 'dead-click', t: 900, id: 'cut' },
      ],
      anomalies: [],
    },
    {
      id: 12613,
      buildId: '0572910',
      sig: '22*',
      print: 'clocks',
      chart: 'plane',
      trace: [
        { op: 'dead-click', t: 950, id: 'cut' },
      ],
      anomalies: [],
    },
  ];

  const { events, filteredFalseAlarms, episodeCount } = extractDeadPresses(episodes);
  assert.equal(episodeCount, 4);
  assert.equal(filteredFalseAlarms, 2);
  assert.equal(events.length, 3);
  assert.equal(events.some((e) => e.control === 'unknown'), false, 'deduped matching unknown anomaly');
  assert.equal(JSON.stringify(events).includes('198.51.100.1'), false, 'must never copy IP');
  assert.equal(JSON.stringify(events).includes('Secret City'), false, 'must never copy location');

  const summary = summarizeDeadPresses(events, { filteredFalseAlarms, episodeCount });
  assert.equal(summary.total, 3);
  assert.equal(summary.groups.length, 2);
  assert.equal(summary.groups[0].kind, 'dead-click');
  assert.equal(summary.groups[0].control, 'cut');
  assert.equal(summary.groups[0].count, 2);
  assert.deepEqual(summary.groups[0].episodeIds, [12612, 12613]);
  assert.equal(summary.groups[1].kind, 'noop-click');
  assert.equal(summary.groups[1].control, 'tc-m');
  assert.equal(summary.groups[1].count, 1);

  const text = formatSummaryText(summary);
  assert.match(text, /real=3, filtered_catalog_false_alarms=2/);
  assert.match(text, /2x dead-click #cut/);
  assert.match(text, /1x noop-click #tc-m/);
});

// Sweep all meters and outcomes, direct and matched readings, unrecorded
// telemetry, missing notes, incomplete coverage, and empty windows. Include
// explicit overcounts alongside groups saved before that outcome existed.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { verdictTable } from '../lib/verdict-table.mjs';

const empty = { from: '2026-12-02', to: '2026-12-14', days: 12, missingDays: ['2026-12-04'],
  missingTelemetryDays: ['2026-12-02', '2026-12-03'], count: 0, groups: [], rows: [] };
const group = { hits: 0, misses: 0, falseAlarms: 0, correctQuiet: 0, unknown: 0 };
const note = { device: 'Phone', date: '2026-12-13', build: 'abc1234', episodeId: 22 };
const summary = {
  ...empty, count: 5,
  groups: [
    { ...group, meter: 'ghosts', print: 'Scrolls', hits: 1, falseAlarms: 1 },
    { ...group, meter: 'skips', print: 'Voronoi', misses: 1 },
    { ...group, meter: 'pops', print: 'Ripples', correctQuiet: 1 },
    { ...group, meter: 'blur', print: 'Clocks', unknown: 1 },
  ],
  rows: [
    { ...note, id: 'n-1213-080001', meter: 'ghosts', view: '442 · Scrolls',
      expected: true, observed: true, outcome: 'hit', basis: 'explicit' },
    { ...note, id: 'n-1213-080002', meter: 'skips', view: '442 · Voronoi',
      expected: true, observed: false, outcome: 'miss', basis: 'telemetry' },
    { ...note, id: 'n-1213-080003', meter: 'ghosts', view: '442 · Scrolls',
      expected: false, observed: true, outcome: 'false-alarm', basis: 'explicit' },
    { ...note, id: 'n-1213-080004', meter: 'pops', view: '442 · Ripples',
      expected: false, observed: false, outcome: 'quiet', basis: 'telemetry' },
    { ...note, id: 'n-1202-080005', date: '2026-12-02', meter: 'blur', view: '442 · Clocks',
      expected: true, observed: null, outcome: 'unknown', basis: 'unmeasured', episodeId: null, build: null },
  ],
};
const words = html => html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();

test('known comparisons show observed peak CPU pressure without changing the agreement score', () => {
  const rows = summary.rows.map((r, i) => ({ ...r, cpuPeak: ['fair', 'critical', 'serious', 'nominal', 'critical'][i],
    readings: i === 0 ? null : { [r.meter]: r.observed ? 3 : 0 } }));
  const html = verdictTable({ ...summary, rows });
  assert.match(html, /2 of 4 comparisons/);
  assert.match(html, /1 nominal or fair · 2 serious or critical · 1 unknown/);
  assert.match(html, /2 clean picture reports with a matched meter reading, 1 had nominal or fair pressure/);
  assert.match(html, /Repeat a slowdown under lower pressure/);
  assert.match(html, /CPU pressure · serious/);
  assert.doesNotMatch(html, /CPU pressure · fair/);
  assert.match(verdictTable(summary), /0 nominal or fair · 0 serious or critical · 4 unknown/);
  assert.doesNotMatch(verdictTable(summary), /Repeat a slowdown/);
});

test('agreement excludes unknown readings and counts explicitly quiet observations', () => {
  const html = verdictTable(summary);
  const [top, details] = html.split('<details class="more">');
  assert.match(top, /2 of 4 comparisons/);
  assert.match(top, /12 days covered · 5 observations/);
  assert.match(top, /Notes missing for Fri 4 Dec/);
  assert.match(top, /No archived telemetry for Wed 2 Dec, Thu 3 Dec/);
  assert.equal(verdictTable({ ...summary, rows: [summary.rows.at(-1), ...summary.rows.slice(0, -1)] }), html);
  assert.match(words(top), /Meter and print Hits Misses False alarms Both quiet Unknown/);
  assert.match(words(top), /Ghosts Scrolls 1 0 1 0 0/);
  assert.match(words(top), /Total 1 1 1 1 1/);
  assert.doesNotMatch(top, /n-1213|abc1234|Episode #22/);
  assert.match(details, /<summary>Show 5 observations/);
  const rows = [...details.matchAll(/<tr>([\s\S]*?)<\/tr>/g)].slice(1).map(m => words(m[1]));
  assert.equal(rows.length, 5);
  assert.match(rows[0], /n-1213-080001 Phone 442 · Scrolls Build abc1234 Episode #22 Ghosts Seen Flagged Your note Hit/);
  assert.match(rows[1], /Skips Seen Quiet Matched episode Miss/);
  assert.match(rows[2], /Ghosts Absent Flagged Your note False alarm/);
  assert.match(rows[3], /Pops Absent Quiet Matched episode Both quiet/);
  assert.match(rows[4], /Build unknown Blur Seen Unknown Unrecorded Unknown/);
  assert.doesNotMatch(rows[4], /Episode|Quiet/);
});

test('explicit overcounts are separate disagreements even when both saw the fault', () => {
  const overcount = { ...note, id: 'n-1213-080006', device: 'M5', view: '248', meter: 'skips',
    expected: true, observed: true, outcome: 'overcount', basis: 'explicit', readings: { skips: 12 } };
  const html = verdictTable({ ...summary, count: 6, rows: [...summary.rows, overcount],
    groups: [...summary.groups, { ...group, meter: 'skips', print: 'unknown', overcounts: 1 }] });
  const [top, details] = html.split('<details class="more">').map(words);
  assert.match(top, /2 of 5 comparisons/);
  assert.match(top, /Meter and print Hits Misses Overcounts False alarms Both quiet Unknown/);
  assert.match(top, /Ghosts Scrolls 1 0 0 1 0 0/);
  assert.match(top, /Skips unknown 0 0 1 0 0 0/);
  assert.match(top, /Total 1 1 1 1 1 1/);
  assert.match(top, /An overcount means you saw the fault less often than the meter reported/);
  assert.match(details, /M5 248 .*Skips Seen Counted too many Your note Episode · 12 skips Overcount/);
  assert.equal(verdictTable({ ...summary, groups: summary.groups.map(g => ({ ...g, overcounts: 0 })) }),
    verdictTable(summary));
});

test('show the raw count and the figure alert separately, including missing coverage', () => {
  const rows = summary.rows.map(r => ({ ...r, readings: { [r.meter]: r.meter === 'blur' ? 'soft' : 1 },
    ...(r.meter === 'pops' && { figure: { alerts: 0, compared: false, incomplete: true } }) }));
  const line = words(verdictTable({ ...summary, rows }));
  assert.match(line, /Episode · 1 pop · 0 figure alerts saved · no confirmed comparison · incomplete details/);
  assert.match(line, /Episode · 1 ghost frame /);
  assert.match(line, /Episode · 1 skip /);
  assert.match(line, /Episode · soft /);
});

test('no notes, no readings and an unmeasured note are distinct', () => {
  assert.match(verdictTable(null), /No meter comparisons available/);
  assert.match(verdictTable(empty), /No observations to compare/);
  assert.doesNotMatch(verdictTable(empty), /<table|<details|0 of 0/);
  const html = verdictTable({ ...empty, count: 1, groups: summary.groups.slice(-1),
    rows: [{ ...summary.rows.at(-1), id: 'n-1210-080001', date: '2026-12-10' }] });
  assert.match(html, /No meter readings available/);
  assert.match(html, /Show 1 observation and/);
  assert.match(html, /Unmeasured/);
  assert.doesNotMatch(html, /0 of 0|NaN|undefined|null/);
});

test('both tables scroll inside the page, have headers and use only escaped comparison fields', () => {
  const attack = '<img src="x">&\'';
  const html = verdictTable({ ...summary, from: attack, missingDays: [attack],
    groups: [{ ...summary.groups[0], print: attack, meter: attack }],
    rows: [{ ...note, view: attack, device: attack, build: attack, episodeId: attack, id: attack,
      meter: attack, outcome: attack, expected: false, observed: false, basis: 'telemetry', text: 'PRIVATE_UNRELATED' }] });
  assert.equal((html.match(/<div class="scroll" tabindex="0" role="region" aria-label="[^"]+"><table class="grid" aria-label="[^"]+"/g) || []).length, 2);
  assert.equal((html.match(/<th scope="col">/g) || []).length, 11);
  assert.equal((html.match(/<th scope="row">/g) || []).length, 3);
  assert.match(html, /&lt;img src=&quot;x&quot;&gt;&amp;&#39;/);
  assert.doesNotMatch(html, /<img|<script|<a\b|<section|<h[12]|PRIVATE_UNRELATED/);
});

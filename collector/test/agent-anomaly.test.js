import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { queryAgentTopEpisodesFromDb, querySummaryFromDb } from '../src/sql-queries.js';
import { parseQueryFilters, rowToEpisode } from '../src/stats-episodes.js';
import { buildAgentMarkdown, buildAgentReport } from '../src/stats-reports.js';

// Cover both histories, measured geometry, image samples, risk estimates,
// timing and direction. Include zero, negative and absent observations.
const evidence = [
  ['visual-stall', { mode: 'play', durationMs: 82, heldFrames: 4 }],
  ['viewport-clip', { pane: 'pattern', source: 'canvas', edge: 'left', offsetPx: 14.5 }],
  ['local-figure-pop', { lost: 2, gained: 0, px: 16.1 }],
  ['feature-label-jump', { copies: 2, meanStepPx: 2, stepPx: 3, px: 92 }],
  ['surface-faceting', { handleErrorPx: 2.5, handleSegments: 20 }],
  ['cut-band-jagged', { bandErrorPx: 3, bandsJagged: 1, bandsChecked: 5 }],
  ['disc-rim-gap', { gapPx: 4, restGapPx: 0.5, samples: 32, arcFraction: 0.75, drsScale: 0.5 }],
  ['surface-alias-risk', { aliasTeeth: 5, aliasPeriodPx: 7, aliasContrast: 11 }],
  ['pan-drift', { source: 'wheel', driftPx: 5, dxPx: -3, dyPx: 4, samples: 3 }],
  ['scrolls-copies', { px: 43, copies: 1 }],
  ['clocks-copies', { px: 48, copies: 2 }],
  ...['drag', 'wheel', 'zoom', 'motion'].map(op => [op + '-cadence-jerk', { cv: 0.81, zeroFrac: 0.3 }]),
].map(([kind, fields], i) => ({ kind, tRelMs: i * 5, severity: 'medium', ...fields }));

test('agent preserves detector evidence and independent counts with zero skips', () => {
  const anomalyKinds = Object.fromEntries(evidence.map(a => [a.kind, 1]));
  const totals = { anomalyEpisodes: 1, totalAnomalies: evidence.length + 1, anomalyKinds };
  const view = { app: 'orbiflow', sig: '*732', print: 'jets', chart: 'disc', skips: 0, pops: 1, frames: 130 };
  const ep = { ...view, id: 41, ts: 1700000000000, anomalyCount: totals.totalAnomalies,
    anomalies: evidence, popEvents: [evidence[1]], deviceLabel: 'Tablet', clientIp: 'PRIVATE_ADDRESS',
    clientLocation: 'PRIVATE_PLACE', diagnostics: { note: 'PRIVATE_NOTE' }, fidelity: { ghostFrames: 0, ghostSamples: 8 } };
  const combo = { ...view, ...totals, sampleEpisodeId: ep.id, sampleApp: ep.app, popCauses: { 'viewport-clip': 1 } };
  const report = buildAgentReport({
    summary: { kpis: { ...totals, totalEpisodes: 1, smoothEpisodes: 1 }, byCombo: [combo] },
    filters: { app: 'orbiflow', anomalyKind: 'visual-stall' }, recentAnomalyEpisodes: [ep],
  });
  assert.equal(report.filters.anomalyKind, 'visual-stall');
  const [hot] = report.hotspots;
  for (const key of Object.keys(totals)) assert.deepEqual(hot[key], totals[key]);
  assert.equal(hot.pops, 1);
  assert.deepEqual(hot.popCauses, combo.popCauses);
  const [recent] = report.recentAnomalyEpisodes;
  assert.deepEqual(recent.anomalies, evidence);
  assert.equal(recent.metrics.ghostFrames, 0);
  assert.equal(recent.metrics.ghostSamples, 8);
  assert.match(report.service.metricDefinitions['surface-alias-risk'], /risk only/);
  assert.match(report.service.metricDefinitions['visual-stall'], /camera/);
  const md = buildAgentMarkdown(report);
  assert.match(md, /anomalyKind.*visual-stall/);
  assert.match(md, /\| 1 \| .*visual-stall:1.*surface-alias-risk:1/);
  assert.match(md, /#41.*0 skips.*16 anomaly records.*15 samples retained.*node tools\/repro-episode.mjs 41/);
  assert.doesNotMatch(md, /PRIVATE_|confirmed ops/);
  for (const { kind, tRelMs, severity, ...fields } of evidence) {
    const line = md.split('\n').find(s => s.includes(`+${tRelMs}ms ${kind} ${severity}`));
    assert.ok(line, kind);
    for (const [key, value] of Object.entries(fields)) assert.ok(line.includes(`${key}=${value}`), key);
  }
});

test('Markdown matches recent JSON by category despite a flood of newer skips, with no extra window queries', async t => {
  const sqlite = new DatabaseSync(':memory:');
  t.after(() => sqlite.close());
  sqlite.exec(readFileSync(new URL('../schema.sql', import.meta.url), 'utf8'));
  let queries = 0;
  const db = { prepare(sql) {
    queries++;
    const stmt = sqlite.prepare(sql);
    return { bind: (...args) => ({
      all: async () => ({ results: stmt.all(...args) }), first: async () => stmt.get(...args),
    }) };
  } };
  const insert = sqlite.prepare(`INSERT INTO episodes
    (ts,received_at,app,sig,print,chart,frames,skips,interval_worst_ms,anomaly_count,anomalies_json,blank_frames,diagnostics_json,device_json)
    VALUES (?,?,'orbiflow','*732','jets','disc',100,?,?,?,?,?,?,'{"autoName":"Tablet","ip":"PRIVATE_ADDRESS","loc":"PRIVATE_PLACE"}')`);
  const now = 1700000000000;
  function add({ skips = 0, interval = 16, alerts = [], blanks = 0, version = 2 } = {}) {
    return insert.run(now - 1, now, skips, interval, alerts.length, JSON.stringify(alerts), blanks,
      JSON.stringify({ metricVersion: version })).lastInsertRowid;
  }
  // Same timestamp forces the id tie break. All IDs must be distinct,
  // including a multi-event episode and a window with only a blank probe.
  for (let i = 0; i < 12; i++) add({ alerts: [evidence[3]] });
  const measured = add({ alerts: evidence, interval: 55 });
  const blank = add({ blanks: 1 });
  add({ blanks: 99, version: 1 });
  for (let i = 0; i < 25; i++) add({ skips: 1 });
  const opts = { includeTimeline: false, includeSessions: false, deviceRows: [] };
  for (const kind of ['', 'pan-drift', 'absent']) {
    const filters = parseQueryFilters(new URLSearchParams({ anomalyKind: kind }), { now });
    const recentAnomalyIds = [];
    queries = 0;
    const summary = await querySummaryFromDb(db, filters, { ...opts, recentAnomalyIds });
    const count = queries;
    queries = 0;
    const ref = await querySummaryFromDb(db, filters, opts);
    assert.equal(queries, count);
    assert.deepEqual(summary.kpis.anomalyKinds, ref.kpis.anomalyKinds);
    for (const recentN of [1, 10]) {
      queries = 0;
      const md = await queryAgentTopEpisodesFromDb(db, filters, { markdownOnly: true, recentAnomalyIds, recentN });
      assert.equal(queries, 2);
      const json = await queryAgentTopEpisodesFromDb(db, filters, { recentN });
      for (const bucket of ['recentSkippedRows', 'recentSlowRows', 'recentAnomalyRows']) {
        assert.deepEqual(md[bucket].map(r => r.id), json[bucket].map(r => r.id), bucket);
      }
      const render = rows => buildAgentMarkdown(buildAgentReport({
        summary, filters, recentN, now,
        recentAnomalyEpisodes: rows.recentAnomalyRows.map(row => rowToEpisode(row)),
        recentSkippedEpisodes: rows.recentSkippedRows.map(row => rowToEpisode(row)),
        recentSlowEpisodes: rows.recentSlowRows.map(row => rowToEpisode(row)),
      }));
      assert.equal(render(md), render(json), 'narrow projection preserves every visible field');
      for (const row of md.recentAnomalyRows) {
        assert.ok(!('device_json' in row || 'client_ip' in row || 'client_loc' in row));
      }
      if (kind || recentN === 1) continue;
      assert.equal(md.recentAnomalyRows.length, 10);
      assert.deepEqual(md.recentAnomalyRows.slice(0, 2).map(r => r.id), [blank, measured]);
      const recentAnomalyEpisodes = md.recentAnomalyRows.map(row => rowToEpisode(row));
      const report = buildAgentReport({ summary, recentAnomalyEpisodes, filters, recentN });
      const brief = buildAgentMarkdown(report);
      assert.match(brief, /Tablet/);
      assert.match(brief, /1 delta blank probes/);
      assert.match(brief, /0 anomaly records, blankFrames=1/);
      assert.doesNotMatch(brief, /blankFrames=99|PRIVATE_/);
      assert.equal(report.recentAnomalyEpisodes[0].metrics.ghostFrames, undefined);
    }
  }
});

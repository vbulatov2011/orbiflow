import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  IngestError,
  LEDGER_SCHEMA,
  SUPPORTED_SCHEMAS,
  appendLedger,
  buildLedgerRecordsFromIngest,
  buildLedgerRecordsFromIos,
  buildLedgerRecordsFromStepped,
  computeSourceRunId,
  ingestPayload,
  ledgerRecordKey,
  resolveIngestDispatch,
} from '../tools/perf/run.mjs';
import {
  COHORT_FIELDS,
  cohortKey,
  compareLedger,
  diffCohorts,
  extractCohort,
  formatCompareReport,
  parseLedgerLines,
  summarizeDisjointIntervals,
  summarizeOverlappingMetrics,
  summarizeSeries,
} from '../tools/perf/compare.mjs';
import {
  checkBeforeCompatibility,
  loadDatasetFromObject,
  renderReport,
  summarizeRun,
} from '../tools/perf/report-gen.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(HERE, '..');
const RUN_MJS = path.join(REPO_ROOT, 'tools/perf/run.mjs');

const BASE_STAMP = {
  timestamp: '2026-12-12T10:00:00Z',
  label: 'base-build',
  commit: '084865d',
  branch: 'main',
  dirty: false,
  machine: { host: 'mini', platform: 'darwin', arch: 'arm64', cpu: 'Apple M4', cores: 10 },
  flags: { opt: null },
  knobs: { q: null },
  notes: null,
};

const CAND_STAMP = {
  ...BASE_STAMP,
  timestamp: '2026-12-12T10:05:00Z',
  label: 'cand-build',
  commit: 'da31302',
};

function makeTmpDir(prefix = 'orbiflow-t2-') {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

// ---- 1. Exact T2 repair-guide fixture & iOS v2 field parity ----

test('T2 guide fixture: orbiflow-bench-ios/v2 ingests 1 row with exact ms fields, perfFrames, and separate syncSamples', () => {
  const fixture = {
    schema: 'orbiflow-bench-ios/v2',
    meta: { browser: 'Safari' },
    scenarios: [{ id: 'clocks', scriptP50Ms: 2, scriptP95Ms: 4, gpuP50Ms: 3, perfFrames: 50 }],
  };

  // Exact 2-arg call from the repair guide
  const rows2 = buildLedgerRecordsFromIngest(fixture, { source: 'auto' });
  assert.equal(rows2.length, 1);
  const r = rows2[0];
  assert.equal(r.schema, LEDGER_SCHEMA);
  assert.equal(r.sourceSchema, 'orbiflow-bench-ios/v2');
  assert.equal(r.source, 'ios');
  assert.equal(r.metricVersion, 'ios/v2');
  assert.equal(r.scenario, 'clocks');
  assert.equal(r.script.p50, 2);
  assert.equal(r.script.p95, 4);
  assert.equal(r.script.mean, null);
  assert.equal(r.script.p99, null);
  assert.equal(r.script.max, null);
  assert.equal(r.gpu.p50, 3);
  assert.equal(r.gpu.p95, null);
  assert.equal(r.gpu.mean, null);
  assert.equal(r.gpu.max, null);
  assert.equal(r.frames, 50);
  assert.equal(r.perfFrames, 50);
  assert.equal(r.syncSamples, null);
  assert.equal(r.machine.browser, 'Safari');
  assert.equal(r.cohort.browser, 'Safari');
  assert.equal(r.cohort.metricVersion, 'ios/v2');
  assert.ok(r.sourceRunId && r.sourceRunId.startsWith('ios-'));
  assert.deepEqual(rows2.summary.reasons, []);
  assert.equal(rows2.summary.inputCount, 1);
  assert.equal(rows2.summary.rejectedCount, 0);
  assert.equal(rows2.summary.writtenCount, 1);

  // 3-arg call with stamp + explicit source='ios' matches identically
  const rows3 = buildLedgerRecordsFromIngest(fixture, BASE_STAMP, { source: 'ios' });
  assert.equal(rows3.length, 1);
  assert.equal(rows3[0].script.p95, 4);
  assert.equal(rows3[0].gpu.p50, 3);
  assert.equal(rows3[0].perfFrames, 50);
  assert.equal(rows3[0].sourceRunId, r.sourceRunId);

  // perfFrames and syncSamples remain strictly distinct when both are present
  const bothCounts = buildLedgerRecordsFromIngest({
    schema: 'orbiflow-bench-ios/v2',
    meta: {
      browser: 'safari',
      model: 'iPad Pro (M1)',
      innerWidth: 1366,
      innerHeight: 1024,
      dpr: 2,
      gpuFrame: true,
    },
    scenarios: [{
      id: 'jets-3333-play',
      sig: '3333',
      chart: 'disc',
      print: 'jets',
      tab: 'pattern',
      dec: 0,
      rate: '60hz',
      scriptP50Ms: 3.2,
      scriptP95Ms: 5.8,
      scriptP99Ms: 6.4,
      scriptMeanMs: 3.4,
      scriptMaxMs: 7.1,
      gpuP50Ms: 2.1,
      gpuP95Ms: 3.5,
      gpuMeanMs: 2.3,
      gpuMaxMs: 4.0,
      perfFrames: 50,
      nSamples: 184,
      skips: 2,
      skipPct: 1.09,
      sync: { frames: 184, skips: 2, skipPct: 1.09, clockHz: 60, every: 1 },
    }],
  }, BASE_STAMP, { source: 'auto' });

  assert.equal(bothCounts.length, 1);
  assert.equal(bothCounts[0].perfFrames, 50);
  assert.equal(bothCounts[0].syncSamples, 184);
  assert.equal(bothCounts[0].frames, 50);
  assert.equal(bothCounts[0].cohort.device, 'iPad Pro (M1)');
  assert.equal(bothCounts[0].cohort.resolution, '1366x1024');
  assert.equal(bothCounts[0].cohort.dpr, 2);
  assert.equal(bothCounts[0].cohort.targetRate, '60hz');
  assert.equal(bothCounts[0].cohort.targetHz, 60);
  assert.equal(bothCounts[0].cohort.view, 'sig=3333|print=jets|chart=disc|tab=pattern|dec=0');
});

// ---- 2. Genuine 0 preserved as 0; missing fields preserved as null (never 0 or 180) ----

test('genuine zero is preserved as 0 and missing fields remain null across iOS, Safari, and stepped', () => {
  // Absent GPU -> gpu: null; genuine 0s preserved as 0
  const iosZero = buildLedgerRecordsFromIngest({
    schema: 'orbiflow-bench-ios/v2',
    meta: { browser: 'Safari' },
    scenarios: [{
      id: 'rest-idle',
      scriptP50Ms: 0,
      scriptP95Ms: 0,
      perfFrames: 0,
      skips: 0,
      sync: { frames: 0, skips: 0 },
    }],
  }, { source: 'auto' });

  assert.equal(iosZero.length, 1);
  assert.equal(iosZero[0].script.p50, 0);
  assert.equal(iosZero[0].script.p95, 0);
  assert.equal(iosZero[0].script.mean, null);
  assert.equal(iosZero[0].script.p99, null);
  assert.equal(iosZero[0].script.max, null);
  assert.equal(iosZero[0].gpu, null);
  assert.equal(iosZero[0].gpu?.p50 ?? null, null);
  assert.equal(iosZero[0].perfFrames, 0);
  assert.equal(iosZero[0].frames, 0);
  assert.equal(iosZero[0].syncSamples, 0);
  assert.equal(iosZero[0].meta.skips, 0);

  // Genuine 0 GPU is distinct from absent GPU
  const iosZeroGpu = buildLedgerRecordsFromIngest({
    schema: 'orbiflow-bench-ios/v2',
    meta: { browser: 'Safari' },
    scenarios: [{ id: 'zero-gpu', scriptP50Ms: 1.5, gpuP50Ms: 0 }],
  }, { source: 'auto' });
  assert.equal(iosZeroGpu.length, 1);
  assert.notEqual(iosZeroGpu[0].gpu, null);
  assert.equal(iosZeroGpu[0].gpu.p50, 0);
  assert.equal(iosZeroGpu[0].gpu.p95, null);
  assert.equal(iosZeroGpu[0].frames, null, 'missing frames must stay null, never default to 180');
  assert.equal(iosZeroGpu[0].perfFrames, null);

  // Safari with missing scriptP95 and missing frames must not fabricate 0 or 180
  const safariMissing = buildLedgerRecordsFromIngest({
    schema: 'orbiflow-bench-safari/v1',
    meta: { browser: 'Safari', mode: 'realtime' },
    runs: [{ id: 'clocks', scriptP50: 2.5, sync: { frames: 90, skips: 0 } }],
  }, BASE_STAMP);
  assert.equal(safariMissing.length, 1);
  assert.equal(safariMissing[0].script.p50, 2.5);
  assert.equal(safariMissing[0].script.p95, null);
  assert.equal(safariMissing[0].gpu, null);
  assert.equal(safariMissing[0].frames, null);
  assert.equal(safariMissing[0].perfFrames, null);
  assert.equal(safariMissing[0].syncSamples, 90);

  // Zero-sample stats object { n: 0, ... } becomes null rather than fake zero
  const steppedZeroN = buildLedgerRecordsFromIngest({
    schema: 'orbiflow-stepped-cost/v1',
    meta: { viewport: { width: 1280, height: 960 }, dpr: 2 },
    runs: [{
      id: 's1',
      script: { n: 10, mean: 1.2, p50: 1.1, p95: 2.0, p99: 2.2, max: 2.5 },
      gpu: { n: 0, mean: 0, p50: 0, p95: 0, p99: 0, max: 0 },
    }],
  }, BASE_STAMP);
  assert.equal(steppedZeroN[0].script.p50, 1.1);
  assert.equal(steppedZeroN[0].gpu, null);
  assert.equal(steppedZeroN[0].frames, null);
});

// ---- 3. Mixed valid + error scenarios ----

test('mixed valid and error scenarios record inputCount, rejectedCount, writtenCount, and reasons', () => {
  const res = ingestPayload({
    schema: 'orbiflow-bench-ios/v2',
    meta: { browser: 'Safari', model: 'iPad Pro (M1)' },
    scenarios: [
      { id: 'clocks-ok', scriptP50Ms: 2, scriptP95Ms: 4, perfFrames: 60 },
      { id: 'clocks-timeout', error: 'Timeout after 45s (2 retries)' },
      { id: 'bad-metrics', unexpectedField: 99 },
      { id: 'jets-ok', scriptP50Ms: 3, scriptP95Ms: 6, gpuP50Ms: 2.5, perfFrames: 120 },
    ],
  }, BASE_STAMP, { source: 'auto' });

  assert.equal(res.inputCount, 4);
  assert.equal(res.rejectedCount, 2);
  assert.equal(res.writtenCount, 2);
  assert.equal(res.records.length, 2);
  assert.equal(res.emptySuite, false);
  assert.equal(res.reasons.length, 2);
  assert.match(res.reasons[0], /clocks-timeout.*Timeout after 45s/);
  assert.match(res.reasons[1], /bad-metrics.*no recognized performance metrics/);
  assert.deepEqual(res.records.map((r) => r.scenario), ['clocks-ok', 'jets-ok']);
});

// ---- 4. Non-empty input producing 0 rows fails loudly BEFORE appending ----

test('non-empty input producing 0 valid rows throws and CLI exits non-zero without appending', () => {
  const allErrors = {
    schema: 'orbiflow-bench-ios/v2',
    meta: { browser: 'Safari' },
    scenarios: [
      { id: 's1', error: 'WebGL context lost' },
      { id: 's2', error: 'Timeout after 45s' },
    ],
  };

  assert.throws(
    () => ingestPayload(allErrors, { source: 'auto' }),
    (err) => {
      assert.ok(err instanceof IngestError);
      assert.equal(err.code, 'ZERO_VALID_ROWS');
      assert.equal(err.summary.inputCount, 2);
      assert.equal(err.summary.rejectedCount, 2);
      assert.equal(err.summary.writtenCount, 0);
      assert.equal(err.summary.reasons.length, 2);
      return true;
    },
  );

  // Non-empty successful input with wrong field names must also fail loudly
  const wrongFields = {
    schema: 'orbiflow-bench-ios/v2',
    ok: true,
    meta: { browser: 'Safari' },
    scenarios: [{ id: 'clocks', bogusMs: 12 }],
  };
  assert.throws(
    () => buildLedgerRecordsFromIngest(wrongFields, { source: 'auto' }),
    (err) => err instanceof IngestError && err.code === 'ZERO_VALID_ROWS',
  );

  // Wrong array property (`runs[]` on iOS v2 instead of `scenarios[]`) must fail loudly
  assert.throws(
    () => buildLedgerRecordsFromIngest({
      schema: 'orbiflow-bench-ios/v2',
      meta: { browser: 'Safari' },
      runs: [{ id: 'clocks', scriptP50Ms: 2, scriptP95Ms: 4, gpuP50Ms: 3, perfFrames: 50 }],
    }, { source: 'auto' }),
    (err) => err instanceof IngestError && err.code === 'INVALID_SHAPE' && /expected scenarios\[\]/i.test(err.message),
  );

  // CLI fails non-zero BEFORE creating or modifying ledger
  const tmp = makeTmpDir();
  try {
    const inFile = path.join(tmp, 'bad.json');
    const ledgerFile = path.join(tmp, 'ledger.jsonl');
    fs.writeFileSync(inFile, JSON.stringify(allErrors));
    let failed = false;
    try {
      execFileSync(process.execPath, [RUN_MJS, '--ingest', inFile, '--ledger', ledgerFile, '--json'], {
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'pipe'],
      });
    } catch (e) {
      failed = true;
      assert.notEqual(e.status, 0);
      const parsed = JSON.parse(e.stdout);
      assert.equal(parsed.ok, false);
      assert.equal(parsed.code, 'ZERO_VALID_ROWS');
      assert.equal(parsed.summary.writtenCount, 0);
    }
    assert.equal(failed, true, 'CLI must exit non-zero on 0 valid rows from non-empty input');
    assert.equal(fs.existsSync(ledgerFile), false, 'ledger must not be created when ingest fails');
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

// ---- 5. Unsupported schema & genuine empty suite ----

test('unsupported schema and source/schema mismatch fail explicitly; genuine empty suite succeeds cleanly', () => {
  assert.throws(
    () => ingestPayload({ schema: 'orbiflow-bench-ios/v99', scenarios: [{ id: 'a', scriptP50Ms: 1 }] }, { source: 'auto' }),
    (err) => err instanceof IngestError && err.code === 'UNSUPPORTED_SCHEMA' && /orbiflow-bench-ios\/v99/.test(err.message),
  );

  assert.throws(
    () => ingestPayload({ schema: 'unknown-bench/v1', runs: [] }, { source: 'auto' }),
    (err) => err instanceof IngestError && err.code === 'UNSUPPORTED_SCHEMA',
  );

  assert.throws(
    () => resolveIngestDispatch({ schema: 'orbiflow-bench-ios/v2', scenarios: [] }, 'safari'),
    (err) => err instanceof IngestError && err.code === 'SOURCE_SCHEMA_MISMATCH',
  );

  // Genuine empty suite across schemas
  for (const emptyPayload of [
    { schema: 'orbiflow-bench-ios/v2', meta: { browser: 'Safari' }, scenarios: [] },
    { schema: 'orbiflow-bench-safari/v1', meta: { browser: 'Safari' }, runs: [] },
    { schema: 'orbiflow-stepped-cost/v1', meta: {}, runs: [] },
  ]) {
    const res = ingestPayload(emptyPayload, BASE_STAMP, { source: 'auto' });
    assert.equal(res.records.length, 0);
    assert.equal(res.inputCount, 0);
    assert.equal(res.rejectedCount, 0);
    assert.equal(res.writtenCount, 0);
    assert.equal(res.emptySuite, true);
    assert.deepEqual(res.reasons, []);
  }

  // CLI exits 0 on genuine empty suite without corrupting existing ledger
  const tmp = makeTmpDir();
  try {
    const inFile = path.join(tmp, 'empty.json');
    const ledgerFile = path.join(tmp, 'ledger.jsonl');
    fs.writeFileSync(inFile, JSON.stringify({ schema: 'orbiflow-bench-ios/v2', meta: { browser: 'Safari' }, scenarios: [] }));
    const out = execFileSync(process.execPath, [RUN_MJS, '--ingest', inFile, '--ledger', ledgerFile, '--json'], { encoding: 'utf8' });
    const parsed = JSON.parse(out);
    assert.equal(parsed.ok, true);
    assert.equal(parsed.appended, 0);
    assert.equal(parsed.summary.emptySuite, true);
    assert.equal(fs.existsSync(ledgerFile), false);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

// ---- 6. Whole-class valid fixtures: Safari, iOS v1/v2, stepped v1/v2, desktop, android, kernels ----

test('all supported benchmark and telemetry schemas ingest cleanly with metricVersion and cohort metadata', () => {
  assert.ok(SUPPORTED_SCHEMAS['orbiflow-bench-ios/v2']);
  assert.ok(SUPPORTED_SCHEMAS['orbiflow-bench-safari/v1']);
  assert.ok(SUPPORTED_SCHEMAS['orbiflow-stepped-cost/v1']);
  assert.ok(SUPPORTED_SCHEMAS['orbiflow-stepped-cost/v2']);

  // iOS v1 (scenarios[] with js*Ms fallback)
  const iosV1 = buildLedgerRecordsFromIos({
    schema: 'orbiflow-bench-ios/v1',
    meta: { browser: 'Safari', model: 'iPad Pro (M1)' },
    scenarios: [{ id: 'disc-3333-chain-fling', jsP50Ms: 3.1, jsP95Ms: 6.2, nSamples: 150 }],
  }, BASE_STAMP);
  assert.equal(iosV1.length, 1);
  assert.equal(iosV1[0].metricVersion, 'ios/v1');
  assert.equal(iosV1[0].script.p50, 3.1);
  assert.equal(iosV1[0].script.p95, 6.2);
  assert.equal(iosV1[0].syncSamples, 150);
  assert.equal(iosV1[0].cohort.measurementMode, 'realtime-raf-js');

  // Safari v1
  const safari = buildLedgerRecordsFromIngest({
    schema: 'orbiflow-bench-safari/v1',
    meta: {
      browser: 'Safari',
      browserVersion: '26.6.2',
      mode: 'stepped',
      viewport: { width: 1280, height: 960, dpr: 2 },
      gpuFrame: true,
    },
    runs: [{
      id: 'jets-3333-play',
      run: 1,
      frames: 180,
      perfFrames: 180,
      warmup: 65,
      scriptP50: 1.8,
      scriptP95: 3.1,
      gpuP50: 1.2,
      sync: { frames: 179, skips: 0 },
    }],
  }, BASE_STAMP);
  assert.equal(safari.length, 1);
  assert.equal(safari[0].source, 'safari');
  assert.equal(safari[0].metricVersion, 'safari/v1');
  assert.equal(safari[0].perfFrames, 180);
  assert.equal(safari[0].syncSamples, 179);
  assert.equal(safari[0].cohort.resolution, '1280x960');
  assert.equal(safari[0].cohort.dpr, 2);
  assert.equal(safari[0].cohort.warmup, 65);

  // Stepped v2 (with T1 fields: drawScript, gpuSync, schedulerPath, measurementMode)
  const steppedV2 = buildLedgerRecordsFromIngest({
    schema: 'orbiflow-stepped-cost/v2',
    meta: {
      viewport: { width: 1376, height: 894 },
      dpr: 2,
      schedulerPath: 'postTask',
      measurementMode: 'stepped-v2',
      warmup: 65,
      targetHz: 60,
      targetRate: '60hz',
    },
    runs: [{
      id: 'clocks-237-uhp',
      run: 1,
      frames: 120,
      perfFrames: 120,
      traceHash: 'k=*237&print=clocks&chart=uhp&play=1&marks=1',
      script: { n: 120, mean: 6.1, p50: 6.0, p95: 7.9, p99: 8.2, max: 8.5 },
      drawScript: { n: 120, mean: 5.9, p50: 5.8, p95: 7.8, p99: 8.0, max: 8.2 },
      gpuSync: { n: 120, mean: 1.1, p50: 1.0, p95: 1.4, p99: 1.5, max: 1.6 },
      invalidSamples: 0,
      timelineDeltaMs: 2000,
    }],
  }, BASE_STAMP);
  assert.equal(steppedV2.length, 1);
  assert.equal(steppedV2[0].metricVersion, 'stepped/v2');
  assert.equal(steppedV2[0].script.p95, 7.9);
  assert.equal(steppedV2[0].drawScript.p95, 7.8);
  assert.equal(steppedV2[0].gpuSync.p95, 1.4);
  assert.equal(steppedV2[0].cohort.schedulerPath, 'postTask');
  assert.equal(steppedV2[0].cohort.measurementMode, 'stepped-v2');
  assert.equal(steppedV2[0].cohort.resolution, '1376x894');
  assert.equal(steppedV2[0].meta.timelineDeltaMs, 2000);

  // Desktop bench scenarios[]
  const desktop = buildLedgerRecordsFromIngest({
    meta: { runner: 'bench-desktop', mode: 'real', innerWidth: 1280, innerHeight: 960, dpr: 2, browserVersion: 'Chrome/140' },
    scenarios: [{ id: 'disc-3333-chain-fling', jsP50Ms: 1.4, jsP95Ms: 2.6, p99Fps: 60, skips: 0, nSamples: 160 }],
  }, BASE_STAMP);
  assert.equal(desktop.length, 1);
  assert.equal(desktop[0].source, 'desktop');
  assert.equal(desktop[0].metricVersion, 'desktop/v1');
  assert.equal(desktop[0].script.p95, 2.6);
  assert.equal(desktop[0].syncSamples, 160);

  // Android bench scenarios[]
  const androidBench = buildLedgerRecordsFromIngest({
    meta: { runner: 'bench-android', model: 'Pixel 9 Pro XL', innerWidth: 412, innerHeight: 915, dpr: 3 },
    scenarios: [{ id: 'disc-3333-chain-fling', jsP50Ms: 4.1, jsP95Ms: 7.5, p99Fps: 59.8, skips: 1, nSamples: 150 }],
  }, BASE_STAMP);
  assert.equal(androidBench.length, 1);
  assert.equal(androidBench[0].source, 'android-bench');
  assert.equal(androidBench[0].cohort.device, 'Pixel 9 Pro XL');
  assert.equal(androidBench[0].cohort.resolution, '412x915');

  // sync-android telemetry suite
  const androidSuite = buildLedgerRecordsFromIngest({
    ok: true,
    suite: 'telemetry',
    device: 'Pixel 9 Pro XL',
    scenarios: [
      { id: 'play', what: 'play', panelHz: 120, frames: 600, compared: 580, skips: 0 },
      { id: 'swipe', what: 'swipe', panelHz: 120, frames: 590, compared: 570, skips: 2 },
    ],
  }, BASE_STAMP);
  assert.equal(androidSuite.length, 2);
  assert.equal(androidSuite[0].source, 'android');
  assert.equal(androidSuite[1].android.skips, 2);
});

// ---- 7. Idempotent re-import by (sourceRunId, scenario, run) ----

test('idempotent re-import by (sourceRunId, scenario) produces zero duplicates and supports in-place upsert', () => {
  const tmp = makeTmpDir();
  try {
    const ledgerPath = path.join(tmp, 'perf-ledger.jsonl');
    const iosFixture = {
      schema: 'orbiflow-bench-ios/v2',
      meta: { browser: 'Safari', model: 'iPad Pro (M1)', timestamp: '2026-12-12T09:00:00Z' },
      scenarios: [
        { id: 'clocks', scriptP50Ms: 2, scriptP95Ms: 4, gpuP50Ms: 3, perfFrames: 50 },
        { id: 'jets', scriptP50Ms: 3, scriptP95Ms: 5, gpuP50Ms: 2, perfFrames: 60 },
      ],
    };

    // Pre-existing legacy record without sourceRunId must stay preserved untouched
    const legacyLine = JSON.stringify({
      schema: 'orbiflow-perf-ledger/v1',
      source: 'stepped',
      label: 'legacy',
      scenario: 'old-trace',
      script: { p50: 5 },
    });
    fs.writeFileSync(ledgerPath, `${legacyLine}\n`, 'utf8');

    const recs1 = buildLedgerRecordsFromIngest(iosFixture, { ...BASE_STAMP, timestamp: '2026-12-12T10:00:00Z' });
    const w1 = appendLedger(ledgerPath, recs1);
    assert.equal(w1.appended, 2);
    assert.equal(w1.updated, 0);
    assert.equal(w1.total, 3);

    // Re-import the exact same payload later (different stamp.timestamp!) -> 0 duplicates
    const recs2 = buildLedgerRecordsFromIngest(iosFixture, { ...BASE_STAMP, timestamp: '2026-12-12T11:30:00Z' });
    assert.equal(recs2[0].sourceRunId, recs1[0].sourceRunId);
    assert.equal(ledgerRecordKey(recs2[0]), ledgerRecordKey(recs1[0]));
    const w2 = appendLedger(ledgerPath, recs2);
    assert.equal(w2.appended, 0);
    assert.equal(w2.unchanged, 2);
    assert.equal(w2.updated, 0);
    assert.equal(w2.total, 3);

    // Re-import with explicit sourceRunId and corrected field -> upserts in place, still 3 total rows
    const explicitId = recs1[0].sourceRunId;
    const upgraded = buildLedgerRecordsFromIngest(
      {
        ...iosFixture,
        scenarios: [{ id: 'clocks', scriptP50Ms: 2.1, scriptP95Ms: 4.2, gpuP50Ms: 3, perfFrames: 50 }],
      },
      BASE_STAMP,
      { source: 'ios', sourceRunId: explicitId },
    );
    const w3 = appendLedger(ledgerPath, upgraded);
    assert.equal(w3.appended, 0);
    assert.equal(w3.updated, 1);
    assert.equal(w3.total, 3);

    const rowsAfter = parseLedgerLines(fs.readFileSync(ledgerPath, 'utf8'));
    assert.equal(rowsAfter.length, 3);
    assert.equal(rowsAfter[0].scenario, 'old-trace');
    const clocksRow = rowsAfter.find((r) => r.scenario === 'clocks');
    assert.equal(clocksRow.script.p95, 4.2);

    // Distinct sourceRunId for same scenario appends as a separate run
    const distinctRun = buildLedgerRecordsFromIngest(iosFixture, CAND_STAMP, { source: 'ios', sourceRunId: 'ios-run-002' });
    const w4 = appendLedger(ledgerPath, distinctRun);
    assert.equal(w4.appended, 2);
    assert.equal(w4.total, 5);

    // Multi-repeat stepped report keeps all 3 repeats and stays 3 rows on re-import
    const steppedLedger = path.join(tmp, 'stepped.jsonl');
    const steppedPayload = {
      schema: 'orbiflow-stepped-cost/v1',
      meta: { html: 'docs/index.html', frames: 180 },
      runs: [1, 2, 3].map((run) => ({
        id: 'jets-3333-play',
        run,
        frames: 180,
        script: { mean: 3, p50: 3, p95: 4, p99: 4.5, max: 5 },
      })),
    };
    const sr1 = buildLedgerRecordsFromStepped(steppedPayload, BASE_STAMP);
    assert.equal(appendLedger(steppedLedger, sr1).total, 3);
    const sr2 = buildLedgerRecordsFromStepped(steppedPayload, { ...BASE_STAMP, timestamp: '2026-12-12T12:00:00Z' });
    const sw2 = appendLedger(steppedLedger, sr2);
    assert.equal(sw2.appended, 0);
    assert.equal(sw2.unchanged, 3);
    assert.equal(sw2.total, 3);

    // CLI idempotent re-import
    const cliIn = path.join(tmp, 'ios-cli.json');
    const cliLedger = path.join(tmp, 'ios-cli.jsonl');
    fs.writeFileSync(cliIn, JSON.stringify(iosFixture));
    const c1 = JSON.parse(execFileSync(process.execPath, [RUN_MJS, '--ingest', cliIn, '--label', 'run1', '--ledger', cliLedger, '--json'], { encoding: 'utf8' }));
    const c2 = JSON.parse(execFileSync(process.execPath, [RUN_MJS, '--ingest', cliIn, '--label', 'run1', '--ledger', cliLedger, '--json'], { encoding: 'utf8' }));
    assert.equal(c1.appended, 2);
    assert.equal(c2.appended, 0);
    assert.equal(c2.total, 2);
    assert.equal(computeSourceRunId(iosFixture, { source: 'ios', schema: 'orbiflow-bench-ios/v2' }), c1.summary.sourceRunId);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

// ---- 8. Cohort-safe comparisons across ALL cohort dimensions ----

test('compareLedger separates every incompatible cohort dimension and exposes unmatchedCohorts & incompatiblePairs', () => {
  const baseCohort = {
    metricVersion: 'stepped/v2',
    device: 'iPad Pro (M1)',
    browser: 'Safari',
    host: 'github-pages',
    iframe: false,
    traceHash: 'k=*237&print=clocks&chart=uhp&play=1&marks=1',
    view: 'sig=*237|print=clocks|chart=uhp|tab=pattern|dec=0',
    resolution: '1376x894',
    dpr: 2,
    tier: 'auto',
    targetRate: '60hz',
    targetHz: 60,
    flags: { inPage: { fastPath: true } },
    warmup: 65,
    schedulerPath: 'postTask',
    measurementMode: 'stepped-v2',
  };

  const mkRecords = (label, cohortOverrides, p50s) => p50s.map((v, i) => ({
    schema: LEDGER_SCHEMA,
    source: 'stepped',
    label,
    commit: label,
    scenario: 'clocks-237',
    run: i + 1,
    metricVersion: cohortOverrides.metricVersion ?? baseCohort.metricVersion,
    cohort: { ...baseCohort, ...cohortOverrides },
    script: { mean: v, p50: v, p95: v + 0.5, p99: v + 0.8, max: v + 1.0 },
    gpu: null,
  }));

  // 8a. Compatible pair compares accurately
  const compatibleRecs = [
    ...mkRecords('base', {}, [8.0, 8.1, 8.2]),
    ...mkRecords('cand', {}, [5.0, 5.1, 5.2]),
  ];
  const okCmp = compareLedger(compatibleRecs, { base: 'base', cand: 'cand', metric: 'p50' });
  assert.equal(okCmp.comparisons.length, 1);
  assert.equal(okCmp.counts.faster, 1);
  assert.equal(okCmp.comparisons[0].verdict, 'FASTER');
  assert.equal(okCmp.comparisons[0].metricVersion, 'stepped/v2');
  assert.equal(okCmp.unmatchedCohorts.length, 0);
  assert.equal(okCmp.incompatiblePairs.length, 0);

  // 8b. Sweep EVERY single cohort dimension as an incompatibility
  const mutations = [
    ['metricVersion', { metricVersion: 'stepped/v1' }],
    ['device', { device: 'iPad Pro (M4)' }],
    ['browser', { browser: 'Chrome' }],
    ['host', { host: 'spacesheep' }],
    ['iframe', { iframe: true }],
    ['traceHash', { traceHash: 'k=*237&print=clocks&chart=uhp&play=1&marks=0' }],
    ['view', { view: 'sig=3333|print=jets|chart=disc|tab=pattern|dec=0' }],
    ['resolution', { resolution: '1280x960' }],
    ['dpr', { dpr: 3 }],
    ['tier', { tier: '1' }],
    ['targetRate', { targetRate: 'native' }],
    ['targetHz', { targetHz: 120 }],
    ['flags', { flags: { inPage: { fastPath: false } } }],
    ['warmup', { warmup: 90 }],
    ['schedulerPath', { schedulerPath: 'MessageChannel' }],
    ['measurementMode', { measurementMode: 'realtime' }],
  ];
  assert.deepEqual(mutations.map(([k]) => k), [...COHORT_FIELDS], 'mutation sweep covers every COHORT_FIELDS member');

  for (const [field, patch] of mutations) {
    const recs = [
      ...mkRecords('base', {}, [8.0, 8.1, 8.2]),
      ...mkRecords('cand', patch, [4.0, 4.1, 4.2]),
    ];
    const cmp = compareLedger(recs, { base: 'base', cand: 'cand', metric: 'p50' });
    assert.equal(cmp.comparisons.length, 0, `${field} mismatch must produce 0 comparisons`);
    assert.equal(cmp.unmatchedCohorts.length, 2, `${field} mismatch must surface both sides in unmatchedCohorts`);
    assert.equal(cmp.incompatiblePairs.length, 1, `${field} mismatch must surface in incompatiblePairs`);
    assert.ok(
      cmp.incompatiblePairs[0].mismatchedFields.includes(field),
      `incompatiblePairs.mismatchedFields must name "${field}" (got ${JSON.stringify(cmp.incompatiblePairs[0].mismatchedFields)})`,
    );
    const reportText = formatCompareReport(cmp);
    assert.match(reportText, /incompatible cohort pairs/);
    assert.match(reportText, new RegExp(field));
  }

  // 8c. Legacy stepped record (no metricVersion -> stepped/v1) never compares with stepped/v2
  const legacyVsV2 = compareLedger([
    { label: 'base', source: 'stepped', scenario: 'clocks', script: { p50: 8 } },
    { label: 'base', source: 'stepped', scenario: 'clocks', script: { p50: 8.1 } },
    { label: 'cand', source: 'stepped', metricVersion: 'stepped/v2', scenario: 'clocks', script: { p50: 3 } },
    { label: 'cand', source: 'stepped', metricVersion: 'stepped/v2', scenario: 'clocks', script: { p50: 3.1 } },
  ], { base: 'base', cand: 'cand' });
  assert.equal(legacyVsV2.comparisons.length, 0);
  assert.deepEqual(legacyVsV2.incompatiblePairs[0].mismatchedFields, ['metricVersion']);

  // 8d. strictFlags=true also enforces matching experiment --opt flags
  const optDiffRecs = [
    ...mkRecords('base', {}, [8.0, 8.1, 8.2]).map((r) => ({ ...r, flags: { opt: 'a:1', inPage: null } })),
    ...mkRecords('cand', {}, [5.0, 5.1, 5.2]).map((r) => ({ ...r, flags: { opt: 'b:1', inPage: null } })),
  ];
  const strictCmp = compareLedger(optDiffRecs, { base: 'base', cand: 'cand', strictFlags: true });
  assert.equal(strictCmp.comparisons.length, 0);
  assert.ok(strictCmp.incompatiblePairs[0].mismatchedFields.includes('flags'));

  // 8e. Mixed ledger: matched cohort compares while extra incompatible cohort stays in unmatchedCohorts
  const mixed = [
    ...mkRecords('base', { device: 'iPad Pro (M1)' }, [8.0, 8.1, 8.2]),
    ...mkRecords('cand', { device: 'iPad Pro (M1)' }, [5.0, 5.1, 5.2]),
    ...mkRecords('cand', { device: 'iPad Pro (M4)' }, [2.0, 2.1, 2.2]),
  ];
  const mixedCmp = compareLedger(mixed, { base: 'base', cand: 'cand' });
  assert.equal(mixedCmp.comparisons.length, 1);
  assert.equal(mixedCmp.comparisons[0].cohort.device, 'iPad Pro (M1)');
  assert.equal(mixedCmp.comparisons[0].script.candMedian, 5.1);
  assert.equal(mixedCmp.unmatchedCohorts.length, 1);
  assert.equal(mixedCmp.unmatchedCohorts[0].side, 'cand');
  assert.equal(mixedCmp.unmatchedCohorts[0].cohort.device, 'iPad Pro (M4)');

  // Helper sanity: extractCohort + cohortKey + diffCohorts
  const c1 = extractCohort(compatibleRecs[0]);
  const c2 = extractCohort(compatibleRecs[3]);
  assert.equal(cohortKey(c1), cohortKey(c2));
  assert.equal(diffCohorts(c1, c2).compatible, true);
});

// ---- 9. Disjoint-interval percentile counterexample & overlapping CPU/GPU separation ----

test('disjoint-interval percentile counterexample: 100 frames (10ms CPU on 1-10, 10ms wait on 11-20) yields p95=10ms, never 20ms', () => {
  const cpu = new Array(100).fill(0);
  const wait = new Array(100).fill(0);
  const frames = [];
  for (let i = 0; i < 100; i++) {
    if (i < 10) cpu[i] = 10;
    else if (i < 20) wait[i] = 10;
    frames.push({ cpuMs: cpu[i], waitMs: wait[i] });
  }

  // Direct component p95s are both 10 ms
  assert.equal(summarizeSeries(cpu).p95, 10);
  assert.equal(summarizeSeries(wait).p95, 10);

  // Pairing per-frame disjoint intervals FIRST yields exact p95 === 10 ms (NOT 20 ms!)
  const byMap = summarizeDisjointIntervals({ cpu, wait });
  assert.equal(byMap.n, 100);
  assert.equal(byMap.components.cpu.p95, 10);
  assert.equal(byMap.components.wait.p95, 10);
  assert.equal(byMap.total.p95, 10);
  assert.notEqual(byMap.total.p95, 20);
  assert.equal(byMap.total.mean, 2);
  assert.equal(byMap.total.p50, 0);

  // Same counterexample via array of per-frame objects
  const byFrames = summarizeDisjointIntervals(frames);
  assert.equal(byFrames.total.p95, 10);
  assert.equal(byFrames.components.cpuMs.p95, 10);
  assert.equal(byFrames.components.waitMs.p95, 10);

  // Mismatched series lengths fail explicitly
  assert.throws(() => summarizeDisjointIntervals({ cpu: [1, 2], wait: [1] }), /mismatched length/);

  // End-to-end compareLedger with disjointFrames at metric='p95'
  const candFrames = frames.map((f) => ({ cpuMs: f.cpuMs * 0.6, waitMs: f.waitMs * 0.6 }));
  const mkDisjointRec = (label, run, fr) => ({
    schema: LEDGER_SCHEMA,
    source: 'stepped',
    metricVersion: 'stepped/v2',
    label,
    commit: label,
    scenario: 'disjoint-counterexample',
    run,
    script: summarizeSeries(fr.map((f) => f.cpuMs)),
    gpu: null,
    disjointFrames: fr,
  });

  const disjointCmp = compareLedger([
    mkDisjointRec('base', 1, frames),
    mkDisjointRec('base', 2, frames),
    mkDisjointRec('base', 3, frames),
    mkDisjointRec('cand', 1, candFrames),
    mkDisjointRec('cand', 2, candFrames),
    mkDisjointRec('cand', 3, candFrames),
  ], { base: 'base', cand: 'cand', metric: 'p95' });

  assert.equal(disjointCmp.comparisons.length, 1);
  assert.equal(disjointCmp.comparisons[0].disjointTotal.baseMedian, 10, 'must be 10 ms, not 20 ms');
  assert.equal(disjointCmp.comparisons[0].disjointTotal.candMedian, 6, 'must be 6 ms, not 12 ms');
  assert.equal(disjointCmp.comparisons[0].disjointTotal.verdict, 'FASTER');

  // Overlapping CPU & GPU are NEVER summed into a fake total!
  const overlap = summarizeOverlappingMetrics({ cpu, gpu: wait });
  assert.equal(overlap.script.p95, 10);
  assert.equal(overlap.gpu.p95, 10);
  assert.equal(overlap.combined, null);

  const overlapRecs = [
    ...[1, 2, 3].map((run) => ({
      schema: LEDGER_SCHEMA,
      source: 'ios',
      metricVersion: 'ios/v2',
      label: 'base',
      scenario: 'overlap-clocks',
      run,
      script: { mean: 2, p50: 2, p95: 10, p99: 10, max: 10 },
      gpu: { mean: 2, p50: 2, p95: 10, p99: 10, max: 10 },
    })),
    ...[1, 2, 3].map((run) => ({
      schema: LEDGER_SCHEMA,
      source: 'ios',
      metricVersion: 'ios/v2',
      label: 'cand',
      scenario: 'overlap-clocks',
      run,
      script: { mean: 1.5, p50: 1.5, p95: 7, p99: 7, max: 7 },
      gpu: { mean: 2, p50: 2, p95: 10, p99: 10, max: 10 },
    })),
  ];
  const overlapCmp = compareLedger(overlapRecs, { base: 'base', cand: 'cand', metric: 'p95' });
  assert.equal(overlapCmp.comparisons.length, 1);
  assert.equal(overlapCmp.comparisons[0].script.baseMedian, 10);
  assert.equal(overlapCmp.comparisons[0].script.candMedian, 7);
  assert.equal(overlapCmp.comparisons[0].gpu.baseMedian, 10);
  assert.equal(overlapCmp.comparisons[0].gpu.candMedian, 10);
  assert.equal(overlapCmp.comparisons[0].total, null, 'overlapping CPU + GPU must not produce a fake summed total');
  assert.equal(overlapCmp.comparisons[0].disjointTotal, null);
  const reportText = formatCompareReport(overlapCmp);
  assert.doesNotMatch(reportText, /script\+gpu/);
});

// ---- 10. report-gen.mjs parity with orbiflow-bench-ios/v2 and metric versions ----

test('report-gen.mjs reads orbiflow-bench-ios/v2 cleanly, preserves 0/null, and guards incompatible before/after', () => {
  const iosV2 = {
    schema: 'orbiflow-bench-ios/v2',
    meta: { browser: 'Safari', model: 'iPad Pro (M1)', innerWidth: 1366, innerHeight: 1024, dpr: 2 },
    scenarios: [
      { id: 'clocks', scriptP50Ms: 2, scriptP95Ms: 4, gpuP50Ms: 3, perfFrames: 50 },
      { id: 'zero-case', scriptP50Ms: 0, scriptP95Ms: 0, perfFrames: 0, skips: 0, sync: { frames: 60, skips: 0 } },
    ],
  };

  const ds = loadDatasetFromObject(iosV2, 'ipad-safari');
  assert.equal(ds.schema, 'orbiflow-bench-ios/v2');
  assert.equal(ds.metricVersion, 'ios/v2');
  assert.equal(ds.scenarios.length, 2);
  const clocks = ds.byId.get('clocks');
  assert.equal(clocks.scriptP50Ms, 2);
  assert.equal(clocks.scriptP95Ms, 4);
  assert.equal(clocks.gpuP50Ms, 3);
  assert.equal(clocks.perfFrames, 50);
  assert.equal(clocks.syncSamples, null);

  const zero = ds.byId.get('zero-case');
  assert.equal(zero.scriptP50Ms, 0);
  assert.equal(zero.gpuP50Ms, null);
  assert.equal(zero.perfFrames, 0);
  assert.equal(zero.syncSamples, 60);

  const summary = summarizeRun(ds.scenarios, ds.meta);
  assert.equal(summary.ok, 2);
  assert.equal(summary.totalPerfFrames, 50);
  assert.equal(summary.totalSyncSamples, 60);

  // Rendering HTML does not crash on missing p99Fps/skipPct and displays mv=ios/v2
  const html = renderReport({
    datasets: [ds],
    notes: null,
    generatedAt: '2026-12-12T10:00:00Z',
    reproCommand: 'node tools/perf/report-gen.mjs --ipad ios.json --out out.html',
  });
  assert.match(html, /mv=ios\/v2/);
  assert.match(html, /clocks/);
  assert.match(html, /0\.00/);

  // Incompatible before (ios/v1 vs ios/v2) is flagged and suppressed instead of computing bogus deltas
  const iosV1Before = {
    schema: 'orbiflow-bench-ios/v1',
    meta: { browser: 'Safari', model: 'iPad Pro (M1)', innerWidth: 1366, innerHeight: 1024, dpr: 2 },
    scenarios: [{ id: 'clocks', jsP50Ms: 5, jsP95Ms: 9, p99Fps: 42, skips: 10, nSamples: 100 }],
  };
  const dsWithBadBefore = loadDatasetFromObject(iosV2, 'ipad-safari', iosV1Before);
  assert.equal(dsWithBadBefore.beforeCompat.compatible, false);
  assert.deepEqual(dsWithBadBefore.beforeCompat.mismatchedFields, ['metricVersion']);
  assert.equal(dsWithBadBefore.before, null);
  assert.equal(checkBeforeCompatibility(ds, dsWithBadBefore.beforeRaw).compatible, false);

  const htmlIncompat = renderReport({
    datasets: [dsWithBadBefore],
    notes: null,
    generatedAt: '2026-12-12T10:00:00Z',
    reproCommand: 'test',
  });
  assert.match(htmlIncompat, /Before omitted: incompatible metricVersion/);

  // Unsupported schema throws explicitly in report-gen too
  assert.throws(
    () => loadDatasetFromObject({ schema: 'orbiflow-bench-ios/v99', scenarios: [] }, 'ipad'),
    /Unsupported schema/,
  );
});

// ---- 11. Parity with T1 stepped-v2 (`stepped-owned-v2`) & 90bb2f3 SOJ / bench-ios fields ----

test('parity with T1 stepped-v2 outputs and 90bb2f3 bench-ios / SOJ / eval-fleet payloads', () => {
  // T1 stepped-cost.mjs emits metricVersion: 'stepped-v2', measurementMode: 'stepped-owned-v2',
  // steppedScriptMs, drawScriptMs, gpuSyncMs, valid, phaseOk, invalidSamples, pendingJobIds
  const t1Payload = {
    schema: 'orbiflow-stepped-cost/v1',
    meta: {
      metricVersion: 'stepped-v2',
      measurementMode: 'stepped-owned-v2',
      schedulerPath: 'postTask',
      targetRate: '60hz',
      targetHz: 60,
      viewport: { width: 1376, height: 894 },
      dpr: 2,
      warmup: 65,
      buildId: '3590898',
    },
    runs: [
      {
        id: 'clocks-237-marks1',
        run: 1,
        frames: 120,
        perfFrames: 120,
        valid: true,
        phaseOk: true,
        invalidSamples: 0,
        pendingJobIds: [],
        timelineDeltaMs: 2000,
        steppedScriptMs: { n: 120, mean: 16.2, p50: 16.2, p95: 29.5, p99: 30.1, max: 31.0 },
        drawScriptMs: { n: 120, mean: 15.8, p50: 15.8, p95: 29.0, p99: 29.6, max: 30.2 },
        gpuSyncMs: { n: 120, mean: 11.0, p50: 10.5, p95: 17.2, p99: 18.0, max: 19.1 },
      },
      {
        id: 'clocks-237-timeout',
        run: 1,
        frames: 120,
        valid: false,
        invalidSamples: 3,
        pendingJobIds: ['job-42'],
        steppedScriptMs: { n: 117, mean: 10, p50: 10, p95: 15, p99: 16, max: 17 },
      },
    ],
  };

  const t1Ingest = ingestPayload(t1Payload, BASE_STAMP);
  assert.equal(t1Ingest.inputCount, 2);
  assert.equal(t1Ingest.rejectedCount, 1);
  assert.equal(t1Ingest.writtenCount, 1);
  assert.match(t1Ingest.reasons[0], /invalid stepped run.*job-42/);
  const t1Row = t1Ingest.records[0];
  assert.equal(t1Row.metricVersion, 'stepped-v2');
  assert.equal(t1Row.cohort.metricVersion, 'stepped-v2');
  assert.equal(t1Row.cohort.measurementMode, 'stepped-owned-v2');
  assert.equal(t1Row.cohort.schedulerPath, 'postTask');
  assert.equal(t1Row.script.p95, 29.5);
  assert.equal(t1Row.drawScript.p95, 29.0);
  assert.equal(t1Row.gpuSync.p95, 17.2);
  assert.equal(t1Row.meta.phaseOk, true);
  assert.equal(t1Row.meta.timelineDeltaMs, 2000);
  assert.equal(t1Row.meta.buildId, '3590898');

  // Legacy stepped/v1 row must NOT compare against stepped-v2 row
  const legacyRow = buildLedgerRecordsFromStepped({
    schema: 'orbiflow-stepped-cost/v1',
    meta: { viewport: { width: 1376, height: 894 }, dpr: 2, warmup: 65, schedulerPath: 'postTask' },
    runs: [{ id: 'clocks-237-marks1', run: 1, frames: 120, script: { mean: 0.1, p50: 0.1, p95: 0.2, p99: 0.2, max: 0.2 } }],
  }, { ...BASE_STAMP, label: 'legacy-base' })[0];
  const cmpCross = compareLedger([legacyRow, { ...t1Row, label: 't1-cand' }], { base: 'legacy-base', cand: 't1-cand' });
  assert.equal(cmpCross.comparisons.length, 0);
  assert.ok(cmpCross.incompatiblePairs[0].mismatchedFields.includes('metricVersion'));

  // 90bb2f3 bench-ios.mjs upgraded fields (buildId, redacted <lan-ip>, fidelity, tier)
  const iosUpgraded = buildLedgerRecordsFromIngest({
    schema: 'orbiflow-bench-ios/v2',
    meta: {
      runner: 'bench-ios',
      buildId: 'c0b1dc2',
      browser: 'safari',
      host: '<lan-ip>',
      model: 'iPad Pro (M1)',
      dpr: 2,
      innerWidth: 1366,
      innerHeight: 1024,
    },
    scenarios: [{
      id: 'waves-642-drag',
      scriptP50Ms: 2.1,
      scriptP95Ms: 4.5,
      gpuP50Ms: 1.9,
      perfFrames: 90,
      nSamples: 180,
      skips: 0,
      skipPct: 0,
      pops: 0,
      fidGrade: 'sharp',
      ghostFrames: 0,
      tier: 2,
    }],
  }, { source: 'auto' });
  assert.equal(iosUpgraded.length, 1);
  assert.equal(iosUpgraded[0].commit, 'c0b1dc2');
  assert.equal(iosUpgraded[0].cohort.host, null, 'redacted <lan-ip> must normalize to null host');
  assert.equal(iosUpgraded[0].cohort.tier, 2);
  assert.equal(iosUpgraded[0].meta.pops, 0);
  assert.equal(iosUpgraded[0].meta.fidGrade, 'sharp');
  assert.equal(iosUpgraded[0].meta.ghostFrames, 0);
  assert.equal(iosUpgraded[0].perfFrames, 90);
  assert.equal(iosUpgraded[0].syncSamples, 180);

  // 90bb2f3 orbiflow-soj-eval/v1 and orbiflow-eval-fleet/v2 preserve missing as null and 0 as 0
  const soj = ingestPayload({
    schema: 'orbiflow-soj-eval/v1',
    build: { buildId: 'c0b1dc2' },
    device: { label: 'M1 iPad', browser: 'Safari' },
    scenarios: [{ id: 'jets-3333-play', frames: 192, skips: 0, skipPct: 0, jsP50Ms: 1.2 }],
  }, BASE_STAMP);
  assert.equal(soj.records[0].source, 'soj');
  assert.equal(soj.records[0].metricVersion, 'soj/v1');
  assert.equal(soj.records[0].script.p50, 1.2);
  assert.equal(soj.records[0].script.p95, null, 'SOJ ingest must not fabricate p95 from p50');
  assert.equal(soj.records[0].gpu, null);

  const fleet = ingestPayload({
    schema: 'orbiflow-eval-fleet/v2',
    buildId: 'c0b1dc2',
    deviceLabel: 'M4 Mini',
    results: [{ id: 'jets-3333-play', frames: 180, skips: 1, skipPct: 0.56, jsP50Ms: 0.4, jsP95Ms: 0.8 }],
  }, BASE_STAMP);
  assert.equal(fleet.records[0].source, 'eval-fleet');
  assert.equal(fleet.records[0].metricVersion, 'eval-fleet/v2');
  assert.equal(fleet.records[0].script.p95, 0.8);
});
